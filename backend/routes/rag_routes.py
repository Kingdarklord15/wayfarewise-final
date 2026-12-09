from functools import wraps

from flask import Blueprint, jsonify, request

from config.settings import Config
from controllers import rag_controller as c
from middleware.rate_limit import rate_limit

rag_bp = Blueprint("rag", __name__)


def admin_only(route):
    @wraps(route)
    def wrapper(*args, **kwargs):
        if not Config.ADMIN_TOKEN or request.headers.get("X-Admin-Token") != Config.ADMIN_TOKEN:
            return jsonify({"message": "Admin token required"}), 403
        return route(*args, **kwargs)

    return wrapper


rag_bp.post("/ask")(rate_limit(30)(c.ask))
rag_bp.post("/search")(rate_limit()(c.search))
rag_bp.get("/stats")(c.stats)
rag_bp.post("/reindex")(admin_only(c.reindex))
