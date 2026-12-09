import re

from flask import jsonify, request

from middleware.auth_middleware import create_token
from models.user_model import EmailTaken, create_user, find_user_by_email, serialize_user, verify_password

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def signup():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()[:80]
    email = str(payload.get("email", "")).strip().lower()[:200]
    password = str(payload.get("password", ""))

    errors = {}
    if not name:
        errors["name"] = "Name is required"
    if not EMAIL.match(email):
        errors["email"] = "Enter a valid email"
    if len(password) < 8:
        errors["password"] = "Use at least 8 characters"
    if errors:
        return jsonify({"message": "Please fix the highlighted fields", "errors": errors}), 400
    if find_user_by_email(email):
        return jsonify({"message": "An account with this email already exists", "errors": {"email": "Already registered"}}), 409
    try:
        user = create_user(name, email, password)
    except EmailTaken:
        return jsonify({"message": "An account with this email already exists"}), 409
    return jsonify({"user": user, "token": create_token(user)}), 201


def login():
    payload = request.get_json(silent=True) or {}
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))
    user = find_user_by_email(email) if email else None
    if not user or not verify_password(user, password):
        return jsonify({"message": "Invalid email or password"}), 401
    clean = serialize_user(user)
    return jsonify({"user": clean, "token": create_token(clean)})
