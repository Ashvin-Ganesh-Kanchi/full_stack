"""JWT authentication and password hashing helpers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Any, Callable

import jwt
from flask import g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config


def hash_password(password: str) -> str:
    return generate_password_hash(password, method="pbkdf2:sha256", salt_length=16)


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    return check_password_hash(password_hash, password)


def create_jwt(user: dict[str, Any]) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["user_id"]),
        "email": user["email"],
        "role": user.get("role", "user"),
        "name": user.get("full_name", ""),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=Config.JWT_EXPIRES_HOURS)).timestamp()),
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm="HS256")


def decode_jwt(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, Config.JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None


def _extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return None


def public_user(user: dict[str, Any]) -> dict[str, Any]:
    """Strip sensitive fields before returning user data to the client."""
    return {
        "user_id": user.get("user_id"),
        "full_name": user.get("full_name"),
        "email": user.get("email"),
        "mobile": user.get("mobile"),
        "dob": str(user.get("dob")) if user.get("dob") else None,
        "gender": user.get("gender"),
        "role": user.get("role", "user"),
        "created_at": str(user.get("created_at")) if user.get("created_at") else None,
    }


def login_required(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        payload = decode_jwt(token)
        if not payload:
            return jsonify({"error": "Invalid or expired session token."}), 401
        g.current_user_id = int(payload["sub"])
        g.current_user_role = payload.get("role", "user")
        g.current_user_email = payload.get("email", "")
        return fn(*args, **kwargs)

    return wrapper


def optional_auth(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        g.current_user_id = None
        g.current_user_role = None
        if token:
            payload = decode_jwt(token)
            if payload:
                g.current_user_id = int(payload["sub"])
                g.current_user_role = payload.get("role", "user")
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn: Callable) -> Callable:
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            return jsonify({"error": "Admin authentication required."}), 401
        payload = decode_jwt(token)
        if not payload:
            return jsonify({"error": "Invalid or expired session token."}), 401
        if payload.get("role") != "admin":
            return jsonify({"error": "Forbidden: administrator access required."}), 403
        g.current_user_id = int(payload["sub"])
        g.current_user_role = "admin"
        g.current_user_email = payload.get("email", "")
        return fn(*args, **kwargs)

    return wrapper
