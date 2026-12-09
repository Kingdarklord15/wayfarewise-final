"""Map payloads consumed by the Leaflet frontend."""
from services.data_service import city_coords


def overview_payload(results, trip=None):
    """Markers for a list of recommended destinations (explore map)."""
    origin = city_coords(trip["from_city"]) if trip else None
    return {
        "origin": {"name": trip["from_city"], "lat": origin[0], "lng": origin[1]} if origin else None,
        "destinations": [
            {
                "id": r["id"], "name": r["name"], "state": r["state"], "lat": r["lat"], "lng": r["lng"],
                "score": r.get("match_score"), "cost": r.get("estimated_cost", {}).get("total"),
                "crowd": r.get("crowd_level"), "image": r.get("image"),
            }
            for r in results
        ],
    }


def trip_payload(destination, trip, itinerary_days=None):
    origin = city_coords(trip["from_city"])
    pois = [
        {"id": p["id"], "name": p["name"], "type": p["type"], "lat": p["lat"], "lng": p["lng"],
         "blurb": p["blurb"], "duration_min": p.get("duration_min"), "entry_cost": p.get("entry_cost", 0)}
        for p in destination["pois"]
    ]
    hotels = [
        {"id": f"{destination['id']}-hotel-{i}", "name": h["name"], "type": "hotel", "lat": h["lat"],
         "lng": h["lng"], "price": h["price"], "rating": h["rating"], "style": h["type"]}
        for i, h in enumerate(destination["hotels"])
    ]
    routes = []
    for day in itinerary_days or []:
        routes.append({
            "day": day["day"], "color": day["color"],
            "path": [[s["lat"], s["lng"]] for s in day["stops"]],
            "stop_ids": [s["id"] for s in day["stops"]],
        })
    return {
        "center": {"lat": destination["lat"], "lng": destination["lng"]},
        "destination": {"id": destination["id"], "name": destination["name"], "lat": destination["lat"], "lng": destination["lng"]},
        "origin": {"name": trip["from_city"], "lat": origin[0], "lng": origin[1]} if origin else None,
        "pois": pois,
        "hotels": hotels,
        "routes": routes,
    }
