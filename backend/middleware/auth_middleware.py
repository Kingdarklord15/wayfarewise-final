from datetime import datetime, timezone
from functools import wraps

import jwt
from flask import g, jsonify, request

from config.settings import Config


def create_token(user):
    now = datetime.now(timezone.utc)
    payload = {
        "user_id": user["id"],
        "email": user["email"],
        "iat": now,
        "exp": now + Config.JWT_EXPIRES_DELTA,
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm="HS256")


def _decode(header):
    token = header.replace("Bearer ", "", 1).strip()
    if not token:
        return None
    return jwt.decode(token, Config.JWT_SECRET, algorithms=["HS256"])


def token_required(route):
    @wraps(route)
    def wrapper(*args, **kwargs):
        try:
            payload = _decode(request.headers.get("Authorization", ""))
        except jwt.ExpiredSignatureError:
            return jsonify({"message": "Session expired, please log in again"}), 401
        except jwt.PyJWTError:
            return jsonify({"message": "Invalid token"}), 401
        if not payload:
            return jsonify({"message": "Authentication required"}), 401
        g.user = payload
        return route(*args, **kwargs)

    return wrapper


def optional_user():
    """Return the user id if a valid token is present, else None (never raises)."""
    try:
        payload = _decode(request.headers.get("Authorization", ""))
        return payload.get("user_id") if payload else None
    except jwt.PyJWTError:
        return None
