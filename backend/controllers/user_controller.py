from flask import g, jsonify, request

from models.trip_model import (
    add_favorite,
    delete_trip,
    list_favorites,
    list_searches,
    list_trips,
    remove_favorite,
    save_trip,
)


def dashboard():
    user_id = g.user["user_id"]
    trips = list_trips(user_id)
    searches = list_searches(user_id)
    favorites = list_favorites(user_id)
    return jsonify({
        "saved_trips": trips,
        "recent_searches": searches,
        "favorites": favorites,
        "stats": {"saved_trips": len(trips), "recent_searches": len(searches), "favorites": len(favorites)},
    })


def favorite():
    payload = request.get_json(silent=True) or {}
    destination = str(payload.get("destination", "")).strip()[:120]
    if not destination:
        return jsonify({"message": "Destination is required"}), 400
    return jsonify(add_favorite(g.user["user_id"], destination)), 201


def unfavorite(destination):
    removed = remove_favorite(g.user["user_id"], destination)
    return jsonify({"removed": removed}), (200 if removed else 404)


def create_trip():
    payload = request.get_json(silent=True) or {}
    if not payload.get("destination"):
        return jsonify({"message": "Trip must include a destination"}), 400
    trip = {
        "destination": payload["destination"],
        "preferences": payload.get("preferences", {}),
        "itinerary": payload.get("itinerary", []),
        "budget": payload.get("budget"),
        "hotel": payload.get("hotel"),
        "notes": str(payload.get("notes", ""))[:2000],
    }
    return jsonify({"saved_trip": save_trip(g.user["user_id"], trip)}), 201


def remove_trip(trip_id):
    if not delete_trip(g.user["user_id"], trip_id):
        return jsonify({"message": "Trip not found"}), 404
    return jsonify({"deleted": True})
