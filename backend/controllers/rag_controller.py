from flask import jsonify, request

from services import rag
from services.data_service import get_destination


def ask():
    body = request.get_json(silent=True) or {}
    question = str(body.get("question", "")).strip()[:800]
    if not question:
        return jsonify({"message": "Question is required"}), 400
    destination_id = body.get("destination_id")
    if destination_id and not get_destination(destination_id):
        return jsonify({"message": "Unknown destination"}), 404
    return jsonify(rag.answer(question, destination_ids=[destination_id] if destination_id else None))


def search():
    body = request.get_json(silent=True) or {}
    query = str(body.get("query", "")).strip()[:500]
    if not query:
        return jsonify({"message": "Query is required"}), 400
    k = max(1, min(10, int(body.get("k", 5))))
    hits = rag.retrieve(query, destination_ids=body.get("destinations"), k=k)
    return jsonify({"results": rag.public_sources(hits)})


def stats():
    return jsonify(rag.index_stats())


def reindex():
    rag.build_index(force=True)
    return jsonify({"status": "reindexed", **rag.index_stats()})
