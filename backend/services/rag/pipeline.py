"""Retrieval-augmented answering: retrieve -> build grounded prompt -> generate (or extract)."""
import re
import time

from config.settings import Config
from services import llm_service
from services.data_service import find_destination_in_text
from services.embedding_service import tokenize
from services.rag.index import get_index

SYSTEM = (
    "You are WayfareWise, a careful Indian travel planner. Answer using ONLY the numbered "
    "sources and trip data provided. Cite sources inline like [1] or [2][3] right after the "
    "facts they support. If the sources do not cover something, say so briefly instead of "
    "guessing, and suggest checking an official source for prices, permits and timings. "
    "Use short paragraphs or bullet lists and **bold** key names. Keep it under 220 words."
)


# Travel-intent query expansion: maps how people ask to how guides are written.
EXPANSIONS = {
    "eat": "food dishes try", "food": "eat dishes", "dish": "food",
    "stay": "accommodation hotel homestay hostel", "hotel": "stay accommodation",
    "cheap": "budget tips low cost", "budget": "cheap cost price", "afford": "budget cheap",
    "when": "best time to visit season", "season": "best time to visit",
    "reach": "getting there flight train bus", "get": "getting there",
    "permit": "permits inner line", "safe": "safety etiquette", "scam": "safety touts",
    "weather": "best time climate", "crowd": "busy crowded weekend peak",
    "altitude": "acclimatisation mountain sickness", "pack": "packing list",
}
PHRASE_EXPANSIONS = {
    "to do": "things to do must see", "to see": "things to do must see", "sightseeing": "things to do must see",
    "get there": "getting there", "how far": "getting there distance", "best time": "season weather",
}


def expand_query(question):
    words = set(re.findall(r"[a-z]+", question.lower()))
    lowered = question.lower()
    extra = [EXPANSIONS[w] for w in words if w in EXPANSIONS]
    extra += [v for k, v in PHRASE_EXPANSIONS.items() if k in lowered]
    return question + (" " + " ".join(extra) if extra else "")


def retrieve(question, destination_ids=None, boost_ids=None, k=None):
    """Return a list of source dicts numbered from 1."""
    mentioned = find_destination_in_text(question)
    filter_ids = destination_ids or (mentioned or None)
    hits = get_index().search(
        expand_query(question),
        k=k or Config.RAG_TOP_K,
        destinations=filter_ids,
        boost_destinations=(boost_ids or []) + mentioned,
    )
    for n, hit in enumerate(hits, start=1):
        hit["n"] = n
    return hits


def format_context(sources):
    blocks = []
    for s in sources:
        blocks.append(f"[{s['n']}] {s['title']} — {s['section']}\n{s['text']}")
    return "\n\n".join(blocks)


def build_prompt(question, sources, extra_context=""):
    parts = [f"Question: {question}"]
    if extra_context:
        parts.append(f"Trip data from the recommendation engine:\n{extra_context}")
    parts.append(f"Sources:\n{format_context(sources) if sources else '(no matching sources)'}")
    return "\n\n".join(parts)


_SENT = re.compile(r"(?<=[.!?])\s+(?=[A-Z(\"])|\n+")


def extractive_answer(question, sources, max_points=5):
    """No-LLM fallback: pick the most relevant sentences and cite them."""
    if not sources:
        return (
            "I couldn't find that in the WayfareWise travel guides yet. "
            "Try naming a destination, or add a guide to `backend/knowledge/`."
        )
    q_terms = set(tokenize(expand_query(question)))
    scored = []
    for rank, s in enumerate(sources):
        for sentence in _SENT.split(s["text"]):
            sentence = sentence.strip(" -*")
            if len(sentence) < 25:
                continue
            overlap = len(q_terms & set(tokenize(sentence)))
            section_hit = len(q_terms & set(tokenize(s["section"])))
            scored.append((overlap * 2 + section_hit * 1.5 - rank * 0.8, sentence, s["n"], s["title"]))
    scored.sort(key=lambda x: -x[0])
    picked, seen = [], set()
    for score, sentence, n, _title in scored:
        if sentence in seen or (score <= 0 and len(picked) >= 2):
            continue
        seen.add(sentence)
        picked.append((n, sentence))
        if len(picked) >= max_points:
            break
    picked.sort(key=lambda x: x[0])
    lines = ["**From the travel guides**", ""]
    lines += [f"- {sentence} [{n}]" for n, sentence in picked]
    return "\n".join(lines)


def answer(question, destination_ids=None, extra_context="", boost_ids=None):
    sources = retrieve(question, destination_ids, boost_ids)
    text = llm_service.complete(build_prompt(question, sources, extra_context), SYSTEM)
    mode = "llm"
    if not text:
        text, mode = extractive_answer(question, sources), "extractive"
    return {"answer": text, "sources": public_sources(sources), "mode": mode}


def stream_answer(question, sources, extra_context="", fallback_prefix=""):
    """Yield text deltas for an already-retrieved source list."""
    prompt = build_prompt(question, sources, extra_context)
    try:
        yield from llm_service.stream(prompt, SYSTEM)
        return
    except Exception:  # noqa: BLE001 - no key or API failure -> extractive
        pass
    text = (fallback_prefix + "\n\n" if fallback_prefix else "") + extractive_answer(question, sources)
    for token in re.split(r"(\s+)", text):
        if token:
            yield token
            if not token.isspace():
                time.sleep(0.012)


def public_sources(sources):
    return [
        {
            "n": s["n"],
            "title": s["title"],
            "section": s["section"],
            "destination": s["destination"],
            "source": s["source"],
            "snippet": s["text"][:280] + ("…" if len(s["text"]) > 280 else ""),
            "score": s["score"],
        }
        for s in sources
    ]
