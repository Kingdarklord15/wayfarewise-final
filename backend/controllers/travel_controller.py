import json

from flask import Response, jsonify, request, stream_with_context

from middleware.auth_middleware import optional_user
from models.trip_model import save_search
from services import rag
from services.data_service import all_destinations, find_destination_in_text, get_destination, known_cities
from services.itinerary_service import build_itinerary
from services.map_service import overview_payload, trip_payload
from services.query_parser import parse_message
from services.recommendation_service import (
    budget_optimizer,
    evaluate,
    hidden_gems,
    normalize_trip,
    recommend,
    recommend_hotels,
)
from services.weather_service import weather_for


def _body():
    return request.get_json(silent=True) or {}


def _destination_or_404(destination_id):
    d = get_destination(destination_id)
    if d is None:
        return None, (jsonify({"message": f"Unknown destination '{destination_id}'"}), 404)
    return d, None


def catalogue():
    return jsonify({
        "destinations": [
            {k: d[k] for k in ("id", "name", "state", "region", "lat", "lng", "tags", "rating", "image", "description", "best_seasons")}
            for d in all_destinations()
        ],
        "cities": known_cities(),
    })


def recommendations():
    trip = normalize_trip(_body())
    results = recommend(trip, limit=6)
    user_id = optional_user()
    if user_id:
        save_search(user_id, trip)
    return jsonify({"input": trip, "recommendations": results, "map": overview_payload(results, trip)})


def trip_plan(destination_id):
    """Everything the trip-detail view needs in one round trip."""
    d, err = _destination_or_404(destination_id)
    if err:
        return err
    trip = normalize_trip(_body())
    itinerary = build_itinerary(d, trip)
    return jsonify({
        "destination": evaluate(destination_id, trip),
        "itinerary": itinerary["days"],
        "itinerary_mode": itinerary["mode"],
        "itinerary_sources": itinerary["sources"],
        "hotels": recommend_hotels(d, trip),
        "hidden_gems": hidden_gems(d),
        "budget": budget_optimizer(d, trip),
        "weather": weather_for(d),
        "map": trip_payload(d, trip, itinerary["days"]),
    })


def itinerary():
    body = _body()
    trip = normalize_trip(body)
    destination_id = body.get("destination_id")
    if not destination_id:
        destination_id = recommend(trip, limit=1)[0]["id"]
    d, err = _destination_or_404(destination_id)
    if err:
        return err
    plan = build_itinerary(d, trip)
    return jsonify({"destination": evaluate(d["id"], trip), "itinerary": plan["days"], "mode": plan["mode"],
                    "sources": plan["sources"], "budget": budget_optimizer(d, trip), "map": trip_payload(d, trip, plan["days"])})


def hotels(destination_id):
    d, err = _destination_or_404(destination_id)
    return err or jsonify({"hotels": recommend_hotels(d, normalize_trip(_body()))})


def gems(destination_id):
    d, err = _destination_or_404(destination_id)
    return err or jsonify({"hidden_gems": hidden_gems(d)})


def weather(destination_id):
    d, err = _destination_or_404(destination_id)
    return err or jsonify({"weather": weather_for(d)})


def budget(destination_id):
    d, err = _destination_or_404(destination_id)
    return err or jsonify(budget_optimizer(d, normalize_trip(_body())))


# ------------------------------------------------------------------ chat (recs + RAG)

def _recommendation_context(results):
    lines = []
    for r in results:
        c = r["estimated_cost"]
        lines.append(
            f"- {r['name']} ({r['state']}): {r['match_score']}% match; est. Rs. {c['total']:,} per traveller "
            f"via {c['travel_mode']}; crowd {r['crowd_level']}; {r['weather_suggestion']} Why: {r['why_recommended']}"
        )
    return "\n".join(lines)


def _fallback_intro(results):
    lines = ["**Top matches for you**", ""]
    for i, r in enumerate(results, 1):
        c = r["estimated_cost"]
        lines.append(f"{i}. **{r['name']}**: {r['match_score']}% match, about ₹{c['total']:,}, {r['crowd_level'].lower()} crowds")
    return "\n".join(lines)


def _chat_inputs(body):
    message = str(body.get("message", "")).strip()[:1000]
    trip = parse_message(message, body.get("preferences"))
    mentioned = find_destination_in_text(message)
    results = recommend(trip, limit=3, free_text=message)
    focus = mentioned or [r["id"] for r in results]
    # Retrieval is scoped to the places named in the message, or else to the recommended ones,
    # plus general guides, so cited facts are about the places on screen.
    sources = rag.retrieve(message, destination_ids=focus, boost_ids=focus)
    return message, trip, results, sources


def chat():
    body = _body()
    message, trip, results, sources = _chat_inputs(body)
    if not message:
        return jsonify({"message": "Message is required"}), 400
    text = "".join(rag.stream_answer(message, sources, _recommendation_context(results), _fallback_intro(results)))
    return jsonify({"answer": text, "recommendations": results, "sources": rag.public_sources(sources), "trip": trip})


def chat_stream():
    body = _body()
    message, trip, results, sources = _chat_inputs(body)
    if not message:
        return jsonify({"message": "Message is required"}), 400
    public = rag.public_sources(sources)

    def event(name, data):
        return f"event: {name}\ndata: {json.dumps(data)}\n\n"

    @stream_with_context
    def generate():
        yield event("meta", {"recommendations": results, "sources": public, "trip": trip,
                             "map": overview_payload(results, trip)})
        try:
            for delta in rag.stream_answer(message, sources, _recommendation_context(results), _fallback_intro(results)):
                yield event("delta", {"text": delta})
            yield event("done", {"status": "completed"})
        except Exception as exc:  # noqa: BLE001
            yield event("error", {"message": str(exc)})

    return Response(generate(), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
