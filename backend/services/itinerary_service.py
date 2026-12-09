"""Day-by-day itinerary with real map stops, optionally narrated by the LLM using RAG context."""
import json
import logging
import re

from services import llm_service
from services.data_service import haversine_km
from services.rag.pipeline import format_context, public_sources, retrieve

log = logging.getLogger(__name__)

DAY_MINUTES = 420  # ~7 hours of sightseeing per day
DAY_COLORS = ["#136F7F", "#E89B0C", "#C2413A", "#2F8A4E", "#2B7BD6", "#8A5A2B", "#D6457F"]


def _order_by_proximity(pois, start_lat, start_lng):
    remaining, ordered = list(pois), []
    lat, lng = start_lat, start_lng
    while remaining:
        nxt = min(remaining, key=lambda p: haversine_km(lat, lng, p["lat"], p["lng"]))
        ordered.append(nxt)
        remaining.remove(nxt)
        lat, lng = nxt["lat"], nxt["lng"]
    return ordered


HIGH_ALTITUDE_M = 3000


def plan_stops(destination, days):
    """Distribute POIs across days by duration, keeping nearby stops together."""
    if destination.get("altitude_m", 0) >= HIGH_ALTITUDE_M and days >= 3:
        # Day 1 is reserved for acclimatisation at high altitude.
        rest = plan_stops({**destination, "altitude_m": 0}, days - 1)
        food = [p for p in destination["pois"] if p["type"] == "food"]
        return [food[:1]] + rest
    pois = [p for p in destination["pois"] if p["type"] != "food"]
    food = [p for p in destination["pois"] if p["type"] == "food"]
    ordered = _order_by_proximity(pois, destination["lat"], destination["lng"])

    # Arrival and departure days are lighter; spread the rest evenly up to DAY_MINUTES.
    weights = [1.0] * days
    if days > 1:
        weights[0], weights[-1] = 0.55, 0.7
    total = sum(p.get("duration_min", 90) for p in ordered)
    targets = [min(DAY_MINUTES, total * w / sum(weights)) for w in weights]

    plan = [[] for _ in range(days)]
    day, used = 0, 0
    for poi in ordered:
        need = poi.get("duration_min", 90)
        while day < days - 1 and plan[day] and used + need / 2 > targets[day]:
            day, used = day + 1, 0
        if plan[day] and used + need > DAY_MINUTES * 1.15:
            continue  # out of time on the final day; skip rather than cram
        plan[day].append(poi)
        used += need
    # Fill empty trailing days by re-using light activities and food spots.
    for i, stops in enumerate(plan):
        if food and not any(p["type"] == "food" for p in stops):
            stops.append(food[i % len(food)])
    return plan


def _slot_text(stops, slot):
    if not stops:
        return {
            "morning": "Slow start — breakfast near your stay.",
            "afternoon": "Free time to wander the local market.",
            "evening": "Easy dinner close to your stay.",
        }[slot]
    p = stops[0]
    return f"{p['name']} — {p['blurb']}"


def fallback_days(destination, trip, plan):
    out = []
    high = destination.get("altitude_m", 0) >= HIGH_ALTITUDE_M and len(plan) >= 3
    for i, stops in enumerate(plan):
        sights = [s for s in stops if s["type"] != "food"]
        eats = [s for s in stops if s["type"] == "food"]
        if i == 0 and high:
            out.append({
                "day": 1, "title": "Arrive and acclimatise",
                "morning": f"Fly in from {trip['from_city']} and go straight to your stay. Rest — no exertion today.",
                "afternoon": "Hydrate, eat light, and avoid alcohol. Short flat stroll only if you feel fine.",
                "evening": _slot_text(eats, "evening") if eats else "Early dinner and an early night.",
                "tip": f"{destination['name']} is at about {destination['altitude_m']:,} m — watch for headache or breathlessness.",
            })
            continue
        if not sights:
            out.append({
                "day": i + 1, "title": "Free day and local food",
                "morning": "Sleep in, or revisit the spot you liked most.",
                "afternoon": "Unplanned buffer — useful for weather delays, shopping, or a spa.",
                "evening": _slot_text(eats, "evening"),
                "tip": None,
            })
            continue
        third = max(1, len(sights) // 2)
        morning, afternoon = sights[:third], sights[third:]
        evening = eats or sights[-1:]
        if i == 0:
            title = "Arrive and settle in"
        elif i == len(plan) - 1:
            title = "Last highlights and departure"
        else:
            title = f"{(sights or stops)[0]['name'].split(' (')[0]} day"
        out.append({
            "day": i + 1,
            "title": title,
            "morning": (f"Travel from {trip['from_city']} and check in. Then " if i == 0 else "") + _slot_text(morning, "morning"),
            "afternoon": _slot_text(afternoon, "afternoon"),
            "evening": _slot_text(evening, "evening"),
            "tip": None,
        })
    return out


def _stops_payload(plan):
    return [
        [{"id": s["id"], "name": s["name"], "type": s["type"], "lat": s["lat"], "lng": s["lng"],
          "duration_min": s.get("duration_min", 90)} for s in stops]
        for stops in plan
    ]


def build_itinerary(destination, trip):
    plan = plan_stops(destination, trip["days"])
    days = fallback_days(destination, trip, plan)
    sources = retrieve(
        f"{destination['name']} best time things to do food tips {trip['season']} {' '.join(trip['interests'])}",
        destination_ids=[destination["id"]],
        k=4,
    )
    mode = "template"

    if llm_service.available():
        skeleton = [
            {"day": i + 1, "stops": [s["name"] for s in stops]} for i, stops in enumerate(plan)
        ]
        prompt = (
            f"Trip: {trip['days']} days in {destination['name']} from {trip['from_city']}, "
            f"{trip['group_type']} trip, mood {trip['mood']}, season {trip['season']}, "
            f"budget Rs. {trip['budget']}, interests {', '.join(trip['interests']) or 'open'}.\n"
            f"Fixed day plan (keep these stops on these days):\n{json.dumps(skeleton)}\n\n"
            f"Guide excerpts:\n{format_context(sources)}\n\n"
            "Return ONLY a JSON array, one object per day, with keys: day, title (max 6 words), "
            "morning, afternoon, evening (one practical sentence each, using the stops), "
            "tip (one sentence grounded in the guide excerpts, or null)."
        )
        text = llm_service.complete(prompt, "You write concise, practical travel itineraries as strict JSON.", 1200)
        parsed = _parse_json_array(text)
        if parsed and len(parsed) == len(days):
            for base, new in zip(days, parsed):
                for key in ("title", "morning", "afternoon", "evening", "tip"):
                    if isinstance(new.get(key), str) and new[key].strip():
                        base[key] = new[key].strip()
            mode = "llm"

    stops = _stops_payload(plan)
    for day, day_stops in zip(days, stops):
        day["stops"] = day_stops
        day["color"] = DAY_COLORS[(day["day"] - 1) % len(DAY_COLORS)]
        day["distance_km"] = round(sum(
            haversine_km(a["lat"], a["lng"], b["lat"], b["lng"]) for a, b in zip(day_stops, day_stops[1:])
        ), 1)
    return {"days": days, "mode": mode, "sources": public_sources(sources)}


def _parse_json_array(text):
    if not text:
        return None
    match = re.search(r"\[.*\]", text, re.S)
    if not match:
        return None
    try:
        data = json.loads(match.group())
        return data if isinstance(data, list) else None
    except json.JSONDecodeError:
        return None
