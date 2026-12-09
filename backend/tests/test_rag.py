from services.rag import answer, retrieve
from services.rag.chunker import load_corpus, split_sections
from config.settings import Config


def test_corpus_loads_with_metadata():
    chunks = load_corpus(Config.KNOWLEDGE_DIR)
    assert len(chunks) > 50
    assert {c.destination for c in chunks} >= {"leh", "goa", "general"}
    assert all(c.text.strip() for c in chunks)


def test_sections_split_on_headings():
    sections = dict(split_sections("# T\n\nintro text\n\n## Food\nEat momos.\n\n## Safety\nBe careful."))
    assert sections["Food"] == "Eat momos."
    assert "Safety" in sections


def test_retrieval_finds_the_right_section(tmp_cache):
    hits = retrieve("do I need a permit for Pangong lake")
    assert hits[0]["destination"] == "leh"
    assert hits[0]["section"] == "Permits"


def test_retrieval_respects_destination_filter(tmp_cache):
    hits = retrieve("best time to visit", destination_ids=["goa"])
    assert hits and all(h["destination"] in {"goa", "general"} for h in hits)


def test_query_expansion_maps_eat_to_food(tmp_cache):
    hits = retrieve("what should I eat in varanasi")
    assert hits[0]["section"] == "Food"


def test_extractive_answer_cites_sources(tmp_cache):
    result = answer("When does rafting stop in Rishikesh?")
    assert result["mode"] == "extractive"
    assert "[1]" in result["answer"]
    assert result["sources"][0]["n"] == 1
    assert "monsoon" in result["answer"].lower()
