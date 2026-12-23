"""Health, FAQ, and Support Contact API endpoints."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend import db
from backend.seed_data import FAQS
from backend.services.payment import get_payment_config
from config import Config

support_bp = Blueprint("support", __name__, url_prefix="/api")


@support_bp.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "app": "RailConnect India",
        "database": db.get_db_status(),
        "payment": get_payment_config(),
        "maps_enabled": bool(Config.GOOGLE_MAPS_API_KEY),
        "google_maps_api_key": Config.GOOGLE_MAPS_API_KEY or None,
    }), 200


@support_bp.get("/support/faqs")
def faqs():
    return jsonify({"faqs": FAQS}), 200


@support_bp.post("/support/contact")
def contact():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip()
    subject = str(data.get("subject", "")).strip()
    message = str(data.get("message", "")).strip()

    if len(name) < 2 or "@" not in email or len(subject) < 3 or len(message) < 10:
        return jsonify({"error": "Please fill in your name, valid email, subject, and message (10+ characters)."}), 400

    ticket = db.create_support_ticket({
        "name": name, "email": email, "mobile": data.get("mobile", ""),
        "subject": subject, "message": message,
    })
    return jsonify({
        "ticket_id": ticket["ticket_id"],
        "message": "Your support request has been received. Our team will respond shortly (demo mode).",
    }), 201
