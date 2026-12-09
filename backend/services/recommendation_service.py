"""Explainable hybrid recommender: weighted preference signals + semantic similarity."""
import logging
import re

import numpy as np

from services.data_service import all_destinations, city_coords, get_destination, haversine_km
from services.embedding_service import embed_one, embed_texts, get_embedder

log = logging.getLogger(__name__)

WEIGHTS = {
    "interests": 0.28,
    "budget": 0.18,
    "season": 0.14,
    "mood": 0.14,
    "semantic": 0.12,
    "group": 0.08,
    "days": 0.06,
}

MOOD_SYNONYMS = {
    "relaxed": "relaxing", "relax": "relaxing", "calm": "peaceful", "chill": "relaxing",
    "adventure": "adventurous", "thrill": "adventurous", "party": "party", "nightlife": "party",
    "spiritual": "spiritual", "romance": "romantic", "honeymoon": "romantic", "luxurious": "luxury",
}

SEASONS = ["winter", "spring", "summer", "monsoon", "autumn"]
GROUPS = ["friends", "solo", "couple", "family"]
HOTEL_TYPES = ["budget", "backpacking", "workcation", "family", "luxury"]
FOOD_PER_DAY = {"budget": 600, "backpacking": 550, "workcation": 900, "family": 1000, "luxury": 2200}
REGION_COST = {"islands": 1.35, "north": 1.0, "south": 1.0, "west": 1.05, "east": 0.95}


# --------------------------------------------------------------------------- input

def words(value):
    if isinstance(value, list):
        value = " ".join(str(v) for v in value)
    return [w.strip().lower() for w in re.split(r"[,/|;]+|\s+", str(value or "")) if w.strip()]


def parse_budget(value, default=15000):
    if isinstance(value, (int, float)):
        return max(1000, int(value))
    text = str(value or "").lower().replace(",", "")
    match = re.search(r"(\d+(?:\.\d+)?)\s*(k|lakh|l)\b", text)
    if match:
        mult = 1000 if match.group(2) == "k" else 100000
        return int(float(match.group(1)) * mult)
    digits = re.search(r"\d+", text)
    return max(1000, int(digits.group())) if digits else default


def parse_days(value, default=3):
    if isinstance(value, (int, float)):
        return min(14, max(1, int(value)))
    match = re.search(r"\d+", str(value or ""))
    return min(14, max(1, int(match.group()))) if match else default


def _pick(value, allowed, default):
    value = str(value or "").strip().lower()
    return value if value in allowed else default


def normalize_trip(payload):
    payload = payload or {}
    interests = payload.get("interests") or []
    if isinstance(interests, str):
        interests = words(interests)
    mood_words = [MOOD_SYNONYMS.get(w, w) for w in words(payload.get("mood", "relaxing"))]
    return {
        "from_city": str(payload.get("from_city") or payload.get("from") or "Delhi").strip().title()[:60],
        "budget": parse_budget(payload.get("budget", 15000)),
        "days": parse_days(payload.get("days", 3)),
        "interests": [i for i in interests if i][:12],
        "season": _pick(payload.get("season"), SEASONS, "winter"),
        "group_type": _pick(payload.get("group_type") or payload.get("group"), GROUPS, "friends"),
        "mood": " ".join(mood_words) or "relaxing",
        "hotel_type": _pick(payload.get("hotel_type"), HOTEL_TYPES, "budget"),
    }


# --------------------------------------------------------------------------- semantic

_dest_matrix = None
_dest_ids = None
_dest_backend = None


def destination_profile(d):
    return ". ".join(
        [
            f"{d['name']}, {d['state']}",
            d["description"],
            d["weather_profile"],
            "Good for " + ", ".join(d["tags"]),
            "Moods " + ", ".join(d["moods"]),
            "Highlights " + ", ".join(p["name"] for p in d["pois"]),
            " ".join(d["reviews"]),
        ]
    )


def trip_profile(trip):
    interests = ", ".join(trip["interests"]) or "anything interesting"
    return (
        f"A {trip['mood']} {trip['days']}-day {trip['season']} trip for {trip['group_type']} "
        f"interested in {interests}, staying in {trip['hotel_type']} hotels."
    )


def _destination_vectors():
    global _dest_matrix, _dest_ids, _dest_backend
    backend = get_embedder().name
    if _dest_matrix is None or _dest_backend != backend:
        dests = all_destinations()
        _dest_matrix = embed_texts([destination_profile(d) for d in dests])
        _dest_ids = [d["id"] for d in dests]
        _dest_backend = backend
    return _dest_matrix, _dest_ids, _dest_backend


def semantic_scores(trip, free_text=""):
    matrix, ids, backend = _destination_vectors()
    query = trip_profile(trip) + (" " + free_text if free_text else "")
    sims = matrix @ embed_one(query)
    # Rescale within the catalogue so the strongest semantic match ~1 and weakest ~0.
    lo, hi = float(np.min(sims)), float(np.max(sims))
    scaled = (sims - lo) / (hi - lo) if hi > lo else np.full_like(sims, 0.5)
    return {i: (float(s), float(raw)) for i, s, raw in zip(ids, scaled, sims)}, backend


# --------------------------------------------------------------------------- costs

def travel_estimate(destination, trip):
    origin = city_coords(trip["from_city"])
    if not origin:
        return {"distance_km": None, "mode": "unknown", "cost": int(3500 * REGION_COST.get(destination["region"], 1)), "hours": None}
    straight = haversine_km(origin[0], origin[1], destination["lat"], destination["lng"])
    road = straight * 1.3
    if destination["region"] == "islands" or straight > 1100:
        mode, cost, hours = "flight", 2500 + straight * 3.2, straight / 650 + 3
    elif road > 650:
        mode, cost, hours = "overnight train/bus", road * 2 * 1.5, road / 50
    else:
        mode, cost, hours = "bus/car", road * 2 * 1.8, road / 45
    if mode == "flight":
        cost *= 2  # round trip
    return {"distance_km": round(straight), "mode": mode, "cost": int(round(cost, -2)), "hours": round(hours, 1)}


def cost_breakdown(destination, trip):
    days = trip["days"]
    nights = max(1, days - 1)
    hotel_type = trip["hotel_type"]
    hotels = destination["hotels"]
    hotel = next((h for h in hotels if h["type"] == hotel_type), None) or min(hotels, key=lambda h: h["price"])
    sharing = 1 if trip["group_type"] == "solo" else 2
    region = REGION_COST.get(destination.get("region"), 1.0)
    travel = travel_estimate(destination, trip)
    stay = int(hotel["price"] * nights / sharing)
    food = int(FOOD_PER_DAY[hotel_type] * days * region)
    entry = sum(p.get("entry_cost", 0) for p in destination["pois"][: days * 2])
    activities = int(entry + 450 * days * region)
    total = travel["cost"] + stay + food + activities
    return {
        "travel": travel["cost"],
        "stay": stay,
        "food": food,
        "activities": activities,
        "total": int(round(total, -2)),
        "per": "traveller",
        "hotel_used": hotel["name"],
        "travel_mode": travel["mode"],
        "distance_km": travel["distance_km"],
        "savings_tip": savings_tip(destination, trip, travel),
    }


def savings_tip(destination, trip, travel):
    if travel["mode"] == "flight":
        return "Book flights 3–6 weeks out and fly mid-week; it is the biggest line item."
    if travel["mode"] == "overnight train/bus":
        return "An overnight bus or sleeper train also saves you one night's stay."
    if trip["hotel_type"] == "luxury":
        return "Mix one luxury night with homestays to cut stay costs by ~40%."
    return "Travel Sunday–Thursday: hill-station rooms are often 20–40% cheaper than weekends."


# --------------------------------------------------------------------------- scoring

def _ratio(overlap, total):
    return overlap / total if total else 0.5


def score_destination(d, trip, semantic, estimated_total):
    interests = set(trip["interests"])
    tags = set(d["tags"])
    matched = sorted(interests & tags)
    moods = set(trip["mood"].split())
    dest_moods = set(d["moods"])

    budget = trip['budget']
    if estimated_total <= budget:
        budget_score = 1.0
    else:
        budget_score = max(0.0, 1 - (estimated_total - budget) / budget * 1.5)

    ideal = d["ideal_days"]
    days_gap = 0 if trip["days"] in ideal else min(abs(trip["days"] - x) for x in ideal)

    parts = {
        "interests": _ratio(len(matched), len(interests)),
        "budget": budget_score,
        "season": 1.0 if trip["season"] in d["best_seasons"] else 0.25,
        "mood": _ratio(len(moods & dest_moods), len(moods)),
        "semantic": semantic,
        "group": 1.0 if trip["group_type"] in d["groups"] else 0.3,
        "days": max(0.2, 1 - 0.25 * days_gap),
    }
    score = sum(WEIGHTS[k] * v for k, v in parts.items())
    if interests and not matched:
        score *= 0.7  # user said what they like and this place has none of it
    return min(98, round(score * 100)), {k: round(v, 2) for k, v in parts.items()}, matched


def crowd_level(d, trip):
    crowd = d["popularity"]
    if trip["season"] in d["best_seasons"]:
        crowd += 8
    if trip["days"] <= 2:
        crowd += 4  # weekend-trip pattern
    if crowd >= 85:
        return "High"
    if crowd >= 62:
        return "Medium"
    return "Low"


def weather_suggestion(d, trip):
    season = trip["season"]
    if season in d["best_seasons"]:
        return f"{season.title()} is one of the best seasons for {d['name']}."
    best = ", ".join(s.title() for s in d["best_seasons"][:2])
    return f"{season.title()} is off-season for {d['name']} — {best} is better. Keep buffer time and indoor backups."


def explain(d, trip, score, parts, matched, cost):
    bits = []
    if matched:
        bits.append(f"matches your interest in {', '.join(matched)}")
    if parts["season"] == 1:
        bits.append(f"is in season in {trip['season']}")
    if parts["budget"] == 1:
        bits.append(f"fits your ₹{trip['budget']:,} budget (about ₹{cost['total']:,})")
    elif cost['total'] > trip['budget']:
        bits.append(f"runs about ₹{cost['total'] - trip['budget']:,} over budget")
    if parts["group"] == 1:
        bits.append(f"suits {trip['group_type']} trips")
    if not bits:
        bits.append("is a close overall match to the trip you described")
    return f"{d['name']} " + ", ".join(bits[:-1]) + (" and " if len(bits) > 1 else "") + bits[-1] + "."


def enrich(d, trip, score, parts, matched, cost, raw_semantic, backend):
    return {
        **d,
        "match_score": score,
        "score_breakdown": parts,
        "matched_interests": matched,
        "semantic_score": round(raw_semantic * 100, 1),
        "embedding_source": backend,
        "crowd_level": crowd_level(d, trip),
        "estimated_cost": cost,
        "why_recommended": explain(d, trip, score, parts, matched, cost),
        "weather_suggestion": weather_suggestion(d, trip),
        "review_summary": summarize_reviews_fallback(d),
    }


def recommend(trip, limit=6, free_text="", user_history=None):
    semantic, backend = semantic_scores(trip, free_text)
    results = []
    for d in all_destinations():
        cost = cost_breakdown(d, trip)
        sem_scaled, sem_raw = semantic[d["id"]]
        score, parts, matched = score_destination(d, trip, sem_scaled, cost['total'])
        if user_history and d["id"] in user_history:
            score = min(98, score + 2)
        results.append(enrich(d, trip, score, parts, matched, cost, sem_raw, backend))
    results.sort(key=lambda r: (r["match_score"], r["rating"]), reverse=True)
    return results[:limit]


def evaluate(destination_id, trip):
    """Score one specific destination (used when the user picks a card)."""
    d = get_destination(destination_id)
    if d is None:
        return None
    semantic, backend = semantic_scores(trip)
    cost = cost_breakdown(d, trip)
    score, parts, matched = score_destination(d, trip, semantic[d["id"]][0], cost['total'])
    return enrich(d, trip, score, parts, matched, cost, semantic[d["id"]][1], backend)


# --------------------------------------------------------------------------- extras

def recommend_hotels(d, trip):
    per_night_budget = trip['budget'] * 0.35 / max(1, trip["days"] - 1)
    out = []
    for h in d["hotels"]:
        score = 70
        if h["type"] == trip["hotel_type"]:
            score += 20
        if h["price"] <= per_night_budget:
            score += 8
        elif h["price"] > per_night_budget * 1.6:
            score -= 12
        score += int((h["rating"] - 4.0) * 10)
        out.append({**h, "match_score": max(40, min(99, score)), "destination": d["name"],
                    "within_budget": h["price"] <= per_night_budget})
    return sorted(out, key=lambda h: h["match_score"], reverse=True)


def hidden_gems(d):
    return [
        {"id": p["id"], "name": p["name"], "reason": p["blurb"], "lat": p["lat"], "lng": p["lng"], "crowd": "Low"}
        for p in d["pois"] if p["type"] == "gem"
    ]


def summarize_reviews_fallback(d):
    return " ".join(d["reviews"][:2])


def budget_optimizer(d, trip):
    breakdown = cost_breakdown(d, trip)
    remaining = trip['budget'] - breakdown["total"]
    tips = [breakdown["savings_tip"]]
    cheapest = min(d["hotels"], key=lambda h: h["price"])
    if remaining < 0 and trip["hotel_type"] != cheapest["type"]:
        alt = cost_breakdown(d, {**trip, "hotel_type": cheapest["type"]})
        tips.append(f"Switching to {cheapest['name']} ({cheapest['type']}) brings the estimate to ₹{alt['total']:,}.")
    if remaining < 0 and trip["days"] > min(d["ideal_days"]):
        shorter = cost_breakdown(d, {**trip, "days": min(d["ideal_days"])})
        tips.append(f"A {min(d['ideal_days'])}-day version costs about ₹{shorter['total']:,}.")
    tips.append("Keep one paid activity per day and fill the rest with free walks and viewpoints.")
    return {
        "destination": d["name"],
        "budget": trip['budget'],
        "breakdown": breakdown,
        "remaining": remaining,
        "status": "within_budget" if remaining >= 0 else "over_budget",
        "tips": tips,
    }
