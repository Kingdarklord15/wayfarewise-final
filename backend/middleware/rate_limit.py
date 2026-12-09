"""Small in-process sliding-window rate limiter (per IP + route).

Good enough for a single instance; put a shared limiter (e.g. Redis) in front for multi-instance deploys.
"""
import time
from collections import defaultdict, deque
from functools import wraps
from threading import Lock

from flask import jsonify, request

from config.settings import Config

_hits = defaultdict(deque)
_lock = Lock()


def rate_limit(per_minute=None):
    def decorator(route):
        @wraps(route)
        def wrapper(*args, **kwargs):
            limit = per_minute or Config.RATE_LIMIT_PER_MIN
            ip = request.headers.get("X-Forwarded-For", request.remote_addr or "?").split(",")[0].strip()
            key = (ip, request.endpoint)
            now = time.monotonic()
            with _lock:
                q = _hits[key]
                while q and now - q[0] > 60:
                    q.popleft()
                if len(q) >= limit:
                    retry = int(60 - (now - q[0])) + 1
                    resp = jsonify({"message": "Too many requests, slow down a little.", "retry_after": retry})
                    resp.status_code = 429
                    resp.headers["Retry-After"] = str(retry)
                    return resp
                q.append(now)
            return route(*args, **kwargs)

        return wrapper

    return decorator


def reset():
    _hits.clear()
