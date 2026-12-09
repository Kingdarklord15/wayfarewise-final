from datetime import datetime, timezone

from pymongo.errors import DuplicateKeyError
from werkzeug.security import check_password_hash, generate_password_hash

from config.db import get_db


class EmailTaken(Exception):
    pass


def create_user(name, email, password):
    user = {
        "name": name.strip(),
        "email": email.strip().lower(),
        "password": generate_password_hash(password),
        "created_at": datetime.now(timezone.utc),
    }
    try:
        result = get_db().users.insert_one(user)
    except DuplicateKeyError as exc:
        raise EmailTaken from exc
    user["_id"] = result.inserted_id
    return serialize_user(user)


def find_user_by_email(email):
    return get_db().users.find_one({"email": email.strip().lower()})


def verify_password(user, password):
    return check_password_hash(user["password"], password)


def serialize_user(user):
    return {"id": str(user.get("_id")), "name": user.get("name", ""), "email": user.get("email", "")}
