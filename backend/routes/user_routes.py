from flask import Blueprint

from controllers import user_controller as c
from middleware.auth_middleware import token_required

user_bp = Blueprint("user", __name__)

user_bp.get("/dashboard")(token_required(c.dashboard))
user_bp.post("/favorite")(token_required(c.favorite))
user_bp.delete("/favorite/<path:destination>")(token_required(c.unfavorite))
user_bp.post("/trips")(token_required(c.create_trip))
user_bp.delete("/trips/<trip_id>")(token_required(c.remove_trip))
