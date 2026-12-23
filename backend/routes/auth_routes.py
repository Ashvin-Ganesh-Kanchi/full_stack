"""Authentication and user profile REST endpoints."""

from __future__ import annotations

import re
import secrets
from datetime import datetime, timedelta, timezone

from flask import Blueprint, g, jsonify, request

from backend import db
from backend.auth import create_jwt, hash_password, login_required, public_user, verify_password

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MOBILE_RE = re.compile(r"^[6-9]\d{9}$")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    mobile = str(data.get("mobile", "")).strip()
    dob = str(data.get("dob", "")).strip() or None
    gender = str(data.get("gender", "Prefer not to say")).strip()
    password = str(data.get("password", ""))
    confirm = str(data.get("confirm_password", ""))

    if len(full_name) < 2:
        return jsonify({"error": "Full name must be at least 2 characters."}), 400
    if not EMAIL_RE.match(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    if not MOBILE_RE.match(mobile):
        return jsonify({"error": "Please enter a valid 10-digit Indian mobile number."}), 400
    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400
    if confirm and password != confirm:
        return jsonify({"error": "Passwords do not match."}), 400
    if gender not in ("Male", "Female", "Other", "Prefer not to say"):
        gender = "Prefer not to say"

    if db.find_user_by_identifier(email):
        return jsonify({"error": "An account with this email already exists."}), 409
    if db.find_user_by_identifier(mobile):
        return jsonify({"error": "An account with this mobile number already exists."}), 409

    user = db.create_user(
        {
            "full_name": full_name,
            "email": email,
            "mobile": mobile,
            "dob": dob,
            "gender": gender,
            "password_hash": hash_password(password),
            "role": "user",
        }
    )
    token = create_jwt(user)
    return jsonify({"token": token, "user": public_user(user), "message": "Account created successfully."}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    identifier = str(data.get("identifier") or data.get("email") or data.get("mobile") or "").strip()
    password = str(data.get("password", ""))

    if not identifier or not password:
        return jsonify({"error": "Email/mobile and password are required."}), 400

    user = db.find_user_by_identifier(identifier)
    if not user or not verify_password(password, user.get("password_hash", "")):
        return jsonify({"error": "Invalid credentials. Please check your email/mobile and password."}), 401

    token = create_jwt(user)
    return jsonify({"token": token, "user": public_user(user), "message": "Welcome back!"}), 200


@auth_bp.post("/logout")
def logout():
    # JWT is stateless; frontend discards token.
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.get("/me")
@login_required
def me():
    user = db.get_user_by_id(g.current_user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404
    return jsonify({"user": public_user(user)}), 200


@auth_bp.put("/profile")
@login_required
def update_profile():
    data = request.get_json(silent=True) or {}
    updates = {}
    if "full_name" in data:
        name = str(data["full_name"]).strip()
        if len(name) < 2:
            return jsonify({"error": "Full name must be at least 2 characters."}), 400
        updates["full_name"] = name
    if "mobile" in data:
        mob = str(data["mobile"]).strip()
        if not MOBILE_RE.match(mob):
            return jsonify({"error": "Enter a valid 10-digit mobile number."}), 400
        existing = db.find_user_by_identifier(mob)
        if existing and int(existing["user_id"]) != g.current_user_id:
            return jsonify({"error": "This mobile number is already used by another account."}), 409
        updates["mobile"] = mob
    if "dob" in data:
        updates["dob"] = str(data["dob"]).strip() or None
    if "gender" in data and data["gender"] in ("Male", "Female", "Other", "Prefer not to say"):
        updates["gender"] = data["gender"]

    user = db.update_user(g.current_user_id, updates)
    return jsonify({"user": public_user(user), "message": "Profile updated successfully."}), 200


@auth_bp.post("/change-password")
@login_required
def change_password():
    data = request.get_json(silent=True) or {}
    current_pw = str(data.get("current_password", ""))
    new_pw = str(data.get("new_password", ""))
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters."}), 400
    user = db.get_user_by_id(g.current_user_id)
    if not user or not verify_password(current_pw, user.get("password_hash", "")):
        return jsonify({"error": "Current password is incorrect."}), 400
    db.update_user(g.current_user_id, {"password_hash": hash_password(new_pw)})
    return jsonify({"message": "Password changed successfully."}), 200


@auth_bp.post("/forgot-password")
def forgot_password():
    data = request.get_json(silent=True) or {}
    identifier = str(data.get("email") or data.get("identifier") or "").strip()
    user = db.find_user_by_identifier(identifier) if identifier else None
    if not user:
        # Generic response to avoid account enumeration
        return jsonify({"message": "If an account exists for that email/mobile, a reset code has been generated."}), 200
    token = secrets.token_hex(3).upper()
    expires = (datetime.now(timezone.utc) + timedelta(minutes=20)).isoformat()
    db.update_user(int(user["user_id"]), {"reset_token": token, "reset_expires": expires})
    return jsonify({
        "message": "Demo reset code generated (in production this is emailed to you).",
        "demo_reset_code": token,
    }), 200


@auth_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True) or {}
    identifier = str(data.get("email") or data.get("identifier") or "").strip()
    code = str(data.get("code", "")).strip().upper()
    new_pw = str(data.get("new_password", ""))
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters."}), 400
    user = db.find_user_by_identifier(identifier)
    if not user or not user.get("reset_token") or user["reset_token"].upper() != code:
        return jsonify({"error": "Invalid reset code or account."}), 400
    db.update_user(
        int(user["user_id"]),
        {"password_hash": hash_password(new_pw), "reset_token": None, "reset_expires": None},
    )
    return jsonify({"message": "Password reset successfully. You can now sign in."}), 200
