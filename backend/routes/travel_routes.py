from flask import Blueprint

from controllers import travel_controller as c
from middleware.rate_limit import rate_limit

travel_bp = Blueprint("travel", __name__)

travel_bp.get("/destinations")(c.catalogue)
travel_bp.post("/recommendations")(rate_limit()(c.recommendations))
travel_bp.post("/plan/<destination_id>")(rate_limit(30)(c.trip_plan))
travel_bp.post("/itinerary")(rate_limit(30)(c.itinerary))
travel_bp.post("/chat")(rate_limit(20)(c.chat))
travel_bp.post("/chat/stream")(rate_limit(20)(c.chat_stream))
travel_bp.post("/hotels/<destination_id>")(c.hotels)
travel_bp.get("/hidden-gems/<destination_id>")(c.gems)
travel_bp.get("/weather/<destination_id>")(c.weather)
travel_bp.post("/budget/<destination_id>")(c.budget)
