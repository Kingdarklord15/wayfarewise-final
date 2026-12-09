from flask import Blueprint

from controllers.auth_controller import login, signup
from middleware.rate_limit import rate_limit

auth_bp = Blueprint("auth", __name__)

auth_bp.post("/signup")(rate_limit(10)(signup))
auth_bp.post("/login")(rate_limit(15)(login))
