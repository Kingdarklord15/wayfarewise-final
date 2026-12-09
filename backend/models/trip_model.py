from datetime import datetime, timezone

from bson import ObjectId
from bson.errors import InvalidId

import config.db as dbmod
from config.db import get_db


def _now():
    return datetime.now(timezone.utc)


def _id_query(trip_id):
    if dbmod.using_memory:
        return trip_id
    try:
        return ObjectId(trip_id)
    except (InvalidId, TypeError):
        return trip_id


def save_trip(user_id, trip):
    document = {"user_id": user_id, "trip": trip, "created_at": _now()}
    result = get_db().trips.insert_one(document)
    document["_id"] = result.inserted_id
    return serialize_trip(document)


def list_trips(user_id, limit=50):
    rows = get_db().trips.find({"user_id": user_id}, sort=[("created_at", -1)], limit=limit)
    return [serialize_trip(t) for t in rows]


def delete_trip(user_id, trip_id):
    return get_db().trips.delete_one({"_id": _id_query(trip_id), "user_id": user_id}).deleted_count > 0


def save_search(user_id, search):
    get_db().searches.insert_one({"user_id": user_id, "search": search, "created_at": _now()})


def list_searches(user_id, limit=8):
    rows = get_db().searches.find({"user_id": user_id}, sort=[("created_at", -1)], limit=limit)
    return [{"query": r.get("search", {}), "created_at": _iso(r.get("created_at"))} for r in rows]


def add_favorite(user_id, destination):
    db = get_db()
    if db.favorites.find_one({"user_id": user_id, "destination": destination}):
        return {"destination": destination, "created": False}
    db.favorites.insert_one({"user_id": user_id, "destination": destination, "created_at": _now()})
    return {"destination": destination, "created": True}


def remove_favorite(user_id, destination):
    return get_db().favorites.delete_one({"user_id": user_id, "destination": destination}).deleted_count > 0


def list_favorites(user_id):
    rows = get_db().favorites.find({"user_id": user_id}, sort=[("created_at", -1)])
    return [r.get("destination") for r in rows]


def serialize_trip(document):
    return {"id": str(document.get("_id")), "trip": document.get("trip", {}), "created_at": _iso(document.get("created_at"))}


def _iso(value):
    return value.isoformat() if hasattr(value, "isoformat") else str(value or "")

