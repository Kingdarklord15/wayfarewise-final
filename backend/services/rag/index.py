"""Hybrid (BM25 + dense vector) index over knowledge chunks, persisted to disk."""
import hashlib
import json
import logging
import math
import threading
from collections import Counter

import numpy as np

from config.settings import Config
from services.embedding_service import get_embedder, tokenize
from services.rag.chunker import Chunk, load_corpus

log = logging.getLogger(__name__)


class BM25:
    def __init__(self, documents, k1=1.4, b=0.75):
        self.k1, self.b = k1, b
        self.docs = [Counter(tokenize(d)) for d in documents]
        self.lengths = [sum(d.values()) for d in self.docs]
        self.avgdl = (sum(self.lengths) / len(self.lengths)) if self.lengths else 0
        df = Counter()
        for doc in self.docs:
            df.update(doc.keys())
        n = len(self.docs)
        self.idf = {t: math.log(1 + (n - f + 0.5) / (f + 0.5)) for t, f in df.items()}

    def scores(self, query):
        terms = tokenize(query)
        out = np.zeros(len(self.docs), dtype=np.float32)
        for i, doc in enumerate(self.docs):
            denom_base = self.k1 * (1 - self.b + self.b * self.lengths[i] / (self.avgdl or 1))
            s = 0.0
            for t in terms:
                f = doc.get(t)
                if f:
                    s += self.idf.get(t, 0) * f * (self.k1 + 1) / (f + denom_base)
            out[i] = s
        return out


class KnowledgeIndex:
    def __init__(self, chunks, vectors, embedder_name):
        self.chunks = chunks
        self.vectors = vectors
        self.embedder_name = embedder_name
        self.bm25 = BM25([f"{c.title} {c.section} {c.text}" for c in chunks])

    def __len__(self):
        return len(self.chunks)

    def search(self, query, k=5, destinations=None, boost_destinations=None, candidate_pool=30):
        """Reciprocal-rank-fusion of BM25 and cosine rankings.

        destinations: hard filter (list of ids); 'general' docs are always allowed.
        boost_destinations: soft preference for these ids.
        """
        if not self.chunks:
            return []
        allowed = np.ones(len(self.chunks), dtype=bool)
        if destinations:
            keep = set(destinations) | {"general"}
            allowed = np.array([c.destination in keep for c in self.chunks])

        query_vec = get_embedder().embed([query])[0]
        dense = self.vectors @ query_vec
        sparse = self.bm25.scores(query)

        dense_rank = _ranks(np.where(allowed, dense, -np.inf))
        sparse_rank = _ranks(np.where(allowed, sparse, -np.inf))
        fused = np.zeros(len(self.chunks), dtype=np.float32)
        rrf_k = 60
        for ranks in (dense_rank, sparse_rank):
            fused += np.where(ranks < candidate_pool, 1.0 / (rrf_k + ranks), 0.0)
        # Section titles are strong intent signals ("Food", "Permits", "Best time to visit").
        q_terms = set(tokenize(query))
        section_bonus = np.array(
            [0.004 * len(q_terms & set(tokenize(c.section))) for c in self.chunks], dtype=np.float32
        )
        fused += section_bonus
        if boost_destinations:
            boost = set(boost_destinations)
            fused += np.array([0.006 if c.destination in boost else 0.0 for c in self.chunks])
        fused[~allowed] = -1

        results, seen_sections = [], set()
        for idx in np.argsort(-fused):
            if fused[idx] <= 0 or len(results) >= k:
                break
            chunk = self.chunks[idx]
            key = (chunk.doc_id, chunk.section)
            if key in seen_sections:
                continue
            seen_sections.add(key)
            results.append(
                {
                    **chunk.to_dict(),
                    "score": round(float(fused[idx]), 5),
                    "dense": round(float(dense[idx]), 4),
                    "bm25": round(float(sparse[idx]), 3),
                }
            )
        return results


def _ranks(scores):
    order = np.argsort(-scores)
    ranks = np.empty_like(order)
    ranks[order] = np.arange(len(scores))
    ranks = ranks.astype(np.float32)
    ranks[~np.isfinite(scores)] = 1e9
    return ranks


_index = None
_lock = threading.Lock()


def _fingerprint(chunks, embedder_name):
    h = hashlib.sha1(embedder_name.encode())
    for c in chunks:
        h.update(c.id.encode())
    return h.hexdigest()[:16]


def build_index(force=False):
    global _index
    with _lock:
        chunks = load_corpus(Config.KNOWLEDGE_DIR)
        embedder = get_embedder()
        fp = _fingerprint(chunks, embedder.name)
        Config.CACHE_DIR.mkdir(parents=True, exist_ok=True)
        vec_path = Config.CACHE_DIR / f"rag-{fp}.npy"
        meta_path = Config.CACHE_DIR / f"rag-{fp}.json"
        vectors = None
        if not force and vec_path.exists() and meta_path.exists():
            try:
                vectors = np.load(vec_path)
                if vectors.shape[0] != len(chunks):
                    vectors = None
            except Exception:  # noqa: BLE001
                vectors = None
        if vectors is None:
            texts = [f"{c.title}. {c.section}. {c.text}" for c in chunks]
            vectors = embedder.embed(texts) if texts else np.zeros((0, 1), dtype=np.float32)
            np.save(vec_path, vectors)
            meta_path.write_text(json.dumps({"embedder": embedder.name, "chunks": len(chunks)}))
            log.info("Embedded %d knowledge chunks with %s", len(chunks), embedder.name)
        _index = KnowledgeIndex(chunks, vectors, embedder.name)
        return _index


def get_index():
    return _index if _index is not None else build_index()


def index_stats():
    idx = get_index()
    docs = sorted({c.doc_id for c in idx.chunks})
    return {
        "documents": len(docs),
        "chunks": len(idx),
        "embedder": idx.embedder_name,
        "sources": docs,
    }


__all__ = ["Chunk", "KnowledgeIndex", "build_index", "get_index", "index_stats"]
