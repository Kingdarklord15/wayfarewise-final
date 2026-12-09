"""Static destination catalogue loaded from data/destinations.json."""
import json
import math
from functools import lru_cache

from config.settings import Config


@lru_cache(maxsize=1)
def _load():
    with open(Config.DATA_DIR / "destinations.json", encoding="utf-8") as fh:
        destinations = json.load(fh)
    with open(Config.DATA_DIR / "cities.json", encoding="utf-8") as fh:
        cities = json.load(fh)
    return destinations, {k.lower(): v for k, v in cities.items()}


def all_destinations():
    return _load()[0]


DESTINATIONS = all_destinations()


def get_destination(destination_id):
    return next((d for d in all_destinations() if d["id"] == destination_id), None)


def find_destination_in_text(text):
    """Return destination ids mentioned by name or id in free text."""
    lowered = (text or "").lower()
    hits = []
    for d in all_destinations():
        names = {d["id"], d["name"].lower(), d["name"].split()[0].lower()}
        if any(n and n in lowered for n in names):
            hits.append(d["id"])
    return hits


def city_coords(name):
    return _load()[1].get((name or "").strip().lower())


def known_cities():
    return sorted({k.title() for k in _load()[1].keys()})


def haversine_km(a_lat, a_lng, b_lat, b_lng):
    r = 6371.0
    p1, p2 = math.radians(a_lat), math.radians(b_lat)
    dp, dl = p2 - p1, math.radians(b_lng - a_lng)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def public_destination(d):
    """Shape returned to clients (drops nothing sensitive, but keeps payload predictable)."""
    return {k: v for k, v in d.items()}
