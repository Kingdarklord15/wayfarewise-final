"""Pluggable text embeddings.

Backends, picked by EMBEDDING_BACKEND (default "auto"):
  openai                -> OpenAI embeddings API (needs OPENAI_API_KEY)
  sentence-transformers -> local all-MiniLM-L6-v2 (pip install -r requirements-ml.txt)
  hashing               -> dependency-free hashed n-gram vectors (always available)

"auto" tries them in that order. Everything returns L2-normalised numpy float32 arrays,
so cosine similarity is a plain dot product.
"""
import hashlib
import logging
import re
import threading

import numpy as np

from config.settings import Config

log = logging.getLogger(__name__)

_TOKEN = re.compile(r"[a-z0-9]+")
_STOP = set("a an the and or of to in on for with at by from is are was be this that it as into your you".split())


def stem(token):
    """Tiny suffix stripper so 'beaches'~'beach', 'treks'~'trek', 'cafes'~'cafe'."""
    if len(token) <= 3 or token.isdigit():
        return token
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith(("ches", "shes", "sses", "xes")):
        return token[:-2]
    if token.endswith("s") and not token.endswith(("ss", "us", "is")):
        return token[:-1]
    if token.endswith("ing") and len(token) > 6:
        return token[:-3]
    return token


def tokenize(text):
    return [stem(t) for t in _TOKEN.findall((text or "").lower()) if t not in _STOP]


def _normalize(matrix):
    matrix = np.asarray(matrix, dtype=np.float32)
    norms = np.linalg.norm(matrix, axis=-1, keepdims=True)
    norms[norms == 0] = 1.0
    return matrix / norms


class HashingEmbedder:
    name = "hashing"

    def __init__(self, dim=2048):
        self.dim = dim

    def _features(self, text):
        tokens = tokenize(text)
        feats = list(tokens)
        feats += [f"{a}_{b}" for a, b in zip(tokens, tokens[1:])]
        for tok in tokens:
            padded = f"#{tok}#"
            feats += [padded[i:i + 4] for i in range(max(1, len(padded) - 3))]
        return feats

    def embed(self, texts):
        out = np.zeros((len(texts), self.dim), dtype=np.float32)
        for row, text in enumerate(texts):
            for feat in self._features(text):
                h = int(hashlib.md5(feat.encode()).hexdigest(), 16)
                out[row, h % self.dim] += 1.0 if (h >> 64) & 1 else -1.0
            out[row] = np.sign(out[row]) * np.log1p(np.abs(out[row]))
        return _normalize(out)


class SentenceTransformerEmbedder:
    name = "sentence-transformers"

    def __init__(self):
        from sentence_transformers import SentenceTransformer  # optional dependency

        self.model = SentenceTransformer("all-MiniLM-L6-v2")

    def embed(self, texts):
        return _normalize(self.model.encode(list(texts), batch_size=32, show_progress_bar=False))


class OpenAIEmbedder:
    name = "openai"

    def __init__(self):
        if not Config.OPENAI_API_KEY:
            raise RuntimeError("OPENAI_API_KEY not configured")
        from openai import OpenAI

        self.client = OpenAI(api_key=Config.OPENAI_API_KEY, timeout=20)
        self.model = Config.OPENAI_EMBEDDING_MODEL

    def embed(self, texts):
        vectors = []
        texts = list(texts)
        for start in range(0, len(texts), 96):
            batch = [t[:8000] or " " for t in texts[start:start + 96]]
            response = self.client.embeddings.create(model=self.model, input=batch)
            vectors.extend(item.embedding for item in response.data)
        return _normalize(vectors)


_embedder = None
_lock = threading.Lock()


def get_embedder():
    global _embedder
    if _embedder is not None:
        return _embedder
    with _lock:
        if _embedder is not None:
            return _embedder
        order = {
            "openai": [OpenAIEmbedder],
            "sentence-transformers": [SentenceTransformerEmbedder],
            "hashing": [HashingEmbedder],
        }.get(Config.EMBEDDING_BACKEND, [OpenAIEmbedder, SentenceTransformerEmbedder, HashingEmbedder])
        if HashingEmbedder not in order:
            order = order + [HashingEmbedder]
        for cls in order:
            try:
                candidate = cls()
                candidate.embed(["warm up"])
                _embedder = candidate
                break
            except Exception as exc:  # noqa: BLE001 - fall through to next backend
                log.info("Embedding backend %s unavailable: %s", cls.__name__, exc)
        log.info("Using embedding backend: %s", _embedder.name)
        return _embedder


def set_embedder(embedder):
    """Test hook."""
    global _embedder
    _embedder = embedder


def embed_texts(texts):
    return get_embedder().embed(texts)


def embed_one(text):
    return embed_texts([text])[0]
