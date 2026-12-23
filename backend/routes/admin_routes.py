"""Admin dashboard REST APIs: Analytics, Trains, Stations, Fares, Bookings & Cancellations."""

from __future__ import annotations

from collections import Counter, defaultdict

from flask import Blueprint, jsonify, request

from backend import db
from backend.auth import admin_required

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/analytics")
@admin_required
def analytics():
    users = db.list_users()
    trains = db.list_trains(include_inactive=True)
    stations = db.list_stations()
    bookings = db.list_all_bookings()

    paid_bookings = [b for b in bookings if b["payment_status"] == "PAID"]
    total_revenue = round(sum(float(b["total_amount"]) for b in paid_bookings), 2)
    cancelled_count = sum(1 for b in bookings if b["booking_status"] == "CANCELLED")
    confirmed_count = sum(1 for b in bookings if b["booking_status"] in ("CONFIRMED", "COMPLETED"))

    route_counter = Counter(f"{b['from_code']} → {b['to_code']}" for b in bookings)
    top_routes = [{"route": r, "bookings": cnt} for r, cnt in route_counter.most_common(6)]

    monthly = defaultdict(lambda: {"bookings": 0, "revenue": 0.0})
    for b in bookings:
        month_key = str(b.get("created_at") or b.get("journey_date") or "")[:7] or "2026-12"
        monthly[month_key]["bookings"] += 1
        if b["payment_status"] == "PAID":
            monthly[month_key]["revenue"] = round(monthly[month_key]["revenue"] + float(b["total_amount"]), 2)
    monthly_stats = [{"month": k, **v} for k, v in sorted(monthly.items())]

    class_dist = Counter(b["class_code"] for b in bookings)
    return jsonify({
        "summary": {
            "total_users": len(users),
            "total_trains": len(trains),
            "total_stations": len(stations),
            "total_bookings": len(bookings),
            "confirmed_bookings": confirmed_count,
            "cancelled_bookings": cancelled_count,
            "total_revenue": total_revenue,
        },
        "top_routes": top_routes,
        "monthly_stats": monthly_stats,
        "class_distribution": [{"class_code": k, "count": v} for k, v in class_dist.items()],
        "is_demo": True,
    }), 200


@admin_bp.get("/users")
@admin_required
def admin_users():
    return jsonify({"users": db.list_users()}), 200


# --- Trains ---
@admin_bp.get("/trains")
@admin_required
def admin_list_trains():
    trains = db.list_trains(include_inactive=True)
    for t in trains:
        t["classes"] = db.get_train_classes(int(t["train_id"]))
    return jsonify({"trains": trains}), 200


@admin_bp.post("/trains")
@admin_required
def admin_create_train():
    data = request.get_json(silent=True) or {}
    required = ("train_number", "train_name", "source_code", "dest_code", "departure_time", "arrival_time", "duration_minutes", "distance_km")
    missing = [k for k in required if not data.get(k)]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400
    try:
        train = db.create_train_admin(data)
        return jsonify({"train": train, "message": "Train added successfully."}), 201
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@admin_bp.put("/trains/<int:train_id>")
@admin_required
def admin_update_train(train_id: int):
    data = request.get_json(silent=True) or {}
    try:
        train = db.update_train_admin(train_id, data)
        if not train:
            return jsonify({"error": "Train not found."}), 404
        return jsonify({"train": train, "message": "Train updated successfully."}), 200
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@admin_bp.delete("/trains/<int:train_id>")
@admin_required
def admin_delete_train(train_id: int):
    try:
        db.delete_train_admin(train_id)
        return jsonify({"message": "Train deleted successfully."}), 200
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# --- Stations ---
@admin_bp.post("/stations")
@admin_required
def admin_create_station():
    data = request.get_json(silent=True) or {}
    for k in ("station_code", "station_name", "city", "state"):
        if not str(data.get(k, "")).strip():
            return jsonify({"error": f"{k} is required."}), 400
    try:
        st = db.create_station(data)
        return jsonify({"station": st, "message": "Station added successfully."}), 201
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@admin_bp.put("/stations/<int:station_id>")
@admin_required
def admin_update_station(station_id: int):
    data = request.get_json(silent=True) or {}
    try:
        st = db.update_station(station_id, data)
        if not st:
            return jsonify({"error": "Station not found."}), 404
        return jsonify({"station": st, "message": "Station updated successfully."}), 200
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


@admin_bp.delete("/stations/<int:station_id>")
@admin_required
def admin_delete_station(station_id: int):
    try:
        db.delete_station(station_id)
        return jsonify({"message": "Station deleted successfully."}), 200
    except Exception as exc:
        return jsonify({"error": f"Cannot delete station (it may be referenced by a train route): {exc}"}), 400


# --- Fares & Availability ---
@admin_bp.put("/fares/<int:train_id>/<class_code>")
@admin_required
def admin_update_fare(train_id: int, class_code: str):
    data = request.get_json(silent=True) or {}
    try:
        updated = db.update_fare_and_availability(train_id, class_code, data)
        return jsonify({"train": updated, "message": f"Updated {class_code.upper()} fare & availability."}), 200
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# --- Bookings & Cancellations ---
@admin_bp.get("/bookings")
@admin_required
def admin_bookings():
    pnr = request.args.get("pnr", "")
    return jsonify({"bookings": db.list_all_bookings(pnr)}), 200


@admin_bp.get("/cancellations")
@admin_required
def admin_cancellations():
    return jsonify({"cancellations": db.list_cancellations()}), 200


@admin_bp.put("/cancellations/<int:cancellation_id>")
@admin_required
def admin_update_cancellation(cancellation_id: int):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "PROCESSED")).upper()
    if status not in ("REQUESTED", "APPROVED", "PROCESSED", "REJECTED"):
        return jsonify({"error": "Invalid cancellation status."}), 400
    remarks = str(data.get("admin_remarks", "")).strip()
    updated = db.update_cancellation_status(cancellation_id, status, remarks)
    if not updated:
        return jsonify({"error": "Cancellation record not found."}), 404
    return jsonify({"cancellation": updated, "message": "Cancellation status updated."}), 200
