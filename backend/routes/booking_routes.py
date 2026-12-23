"""Booking, PNR status, PDF ticket, email confirmation, cancellation & search history APIs."""

from __future__ import annotations

from datetime import date, datetime

from flask import Blueprint, Response, g, jsonify, request

from backend import db
from backend.auth import login_required
from backend.services.email_service import send_booking_email
from backend.services.fare import calculate_cancellation, calculate_fare
from backend.services.pdf_ticket import generate_ticket_pdf

booking_bp = Blueprint("bookings", __name__, url_prefix="/api")

VALID_QUOTAS = {"General", "Tatkal", "Ladies", "Senior Citizen"}
VALID_BERTHS = {"Lower Berth", "Middle Berth", "Upper Berth", "Side Lower", "Side Upper", "No Preference"}


@booking_bp.post("/bookings")
@login_required
def create_booking():
    data = request.get_json(silent=True) or {}
    train_ref = str(data.get("train_id") or data.get("train_number") or "")
    from_code = str(data.get("from_code", "")).upper()
    to_code = str(data.get("to_code", "")).upper()
    jdate = str(data.get("journey_date", "")).strip()
    class_code = str(data.get("class_code", "")).upper()
    quota = str(data.get("quota", "General"))
    passengers_in = data.get("passengers") or []

    if quota not in VALID_QUOTAS:
        return jsonify({"error": "Invalid quota selected."}), 400
    max_pax = 4 if quota == "Tatkal" else 6
    if not isinstance(passengers_in, list) or not (1 <= len(passengers_in) <= max_pax):
        return jsonify({"error": f"Please add between 1 and {max_pax} passengers for {quota} quota."}), 400

    try:
        if datetime.strptime(jdate, "%Y-%m-%d").date() < date.today():
            return jsonify({"error": "Journey date cannot be in the past."}), 400
    except ValueError:
        return jsonify({"error": "Invalid journey date."}), 400

    detail = db.get_train_detail(train_ref, jdate)
    if not detail:
        return jsonify({"error": "Train not found."}), 404

    fs = next((s for s in detail["stops"] if s["station_code"].upper() == from_code), None)
    ts = next((s for s in detail["stops"] if s["station_code"].upper() == to_code), None)
    if not fs or not ts or int(fs["stop_sequence"]) >= int(ts["stop_sequence"]):
        return jsonify({"error": "Invalid boarding or destination station for this train."}), 400

    cls = next((c for c in detail["classes"] if c["class_code"] == class_code), None)
    if not cls:
        return jsonify({"error": f"Class {class_code} is not available on this train."}), 400

    # Validate passengers server-side
    pax_clean = []
    for idx, p in enumerate(passengers_in, start=1):
        name = str(p.get("name", "")).strip()
        if len(name) < 2:
            return jsonify({"error": f"Passenger {idx}: name must be at least 2 characters."}), 400
        try:
            age = int(p.get("age", 0))
        except (TypeError, ValueError):
            return jsonify({"error": f"Passenger {idx}: enter a valid age."}), 400
        if not (1 <= age <= 120):
            return jsonify({"error": f"Passenger {idx}: age must be between 1 and 120."}), 400
        gender = str(p.get("gender", "Male"))
        if gender not in ("Male", "Female", "Other"):
            return jsonify({"error": f"Passenger {idx}: invalid gender."}), 400
        berth = str(p.get("berth_preference", "No Preference"))
        if berth not in VALID_BERTHS:
            berth = "No Preference"
        is_sc = bool(p.get("is_senior_citizen")) or ((gender == "Female" and age >= 58) or (gender != "Female" and age >= 60))
        pax_clean.append({
            "name": name, "age": age, "gender": gender,
            "berth_preference": berth, "is_senior_citizen": is_sc,
            "current_status": "PENDING",
        })

    seg_dist = max(1, int(ts["distance_from_source_km"]) - int(fs["distance_from_source_km"]))
    dist_ratio = min(1.0, seg_dist / max(1, int(detail["distance_km"])))
    fare = calculate_fare(cls, passengers=pax_clean, quota=quota, distance_ratio=dist_ratio)

    for p in pax_clean:
        p["fare_share"] = fare["per_passenger_fare"]

    booking_data = {
        "user_id": g.current_user_id,
        "train_id": int(detail["train_id"]),
        "from_station_id": int(fs["station_id"]),
        "to_station_id": int(ts["station_id"]),
        "journey_date": jdate,
        "class_code": class_code,
        "quota": quota,
        "num_passengers": len(pax_clean),
        "base_fare_total": fare["base_fare_total"],
        "reservation_charge_total": fare["reservation_charge_total"],
        "superfast_charge_total": fare["superfast_charge_total"],
        "quota_charge_total": fare["quota_charge_total"],
        "tax_amount": fare["tax_amount"],
        "discount_amount": fare["discount_amount"],
        "total_amount": fare["total_amount"],
        "booking_status": "PENDING_PAYMENT",
        "payment_status": "PENDING",
        "chart_status": "Chart Not Prepared",
        "is_demo": True,
    }
    booking = db.create_booking_pending(booking_data, pax_clean)
    return jsonify({"booking": booking, "fare": fare}), 201


@booking_bp.get("/bookings")
@login_required
def my_bookings():
    bookings = db.list_user_bookings(g.current_user_id)
    today = date.today().isoformat()
    # Mark past confirmed bookings visually as COMPLETED
    for b in bookings:
        if b["booking_status"] in ("CONFIRMED", "RAC") and str(b["journey_date"]) < today:
            b["display_group"] = "COMPLETED"
        elif b["booking_status"] == "CANCELLED":
            b["display_group"] = "CANCELLED"
        elif b["booking_status"] in ("PENDING_PAYMENT", "FAILED"):
            b["display_group"] = "HISTORY"
        else:
            b["display_group"] = "UPCOMING"
    return jsonify({"bookings": bookings, "is_demo": True}), 200


@booking_bp.get("/bookings/<int:booking_id>")
@login_required
def get_booking(booking_id: int):
    booking = db.get_booking_by_id(booking_id)
    if not booking:
        return jsonify({"error": "Booking not found."}), 404
    if int(booking["user_id"]) != g.current_user_id and g.current_user_role != "admin":
        return jsonify({"error": "Forbidden."}), 403
    return jsonify({"booking": booking, "is_demo": True}), 200


@booking_bp.post("/bookings/<int:booking_id>/cancel")
@login_required
def cancel_booking(booking_id: int):
    booking = db.get_booking_by_id(booking_id)
    if not booking:
        return jsonify({"error": "Booking not found."}), 404
    if int(booking["user_id"]) != g.current_user_id and g.current_user_role != "admin":
        return jsonify({"error": "Forbidden."}), 403
    if booking["booking_status"] == "CANCELLED":
        return jsonify({"error": "This booking is already cancelled."}), 400
    if booking["booking_status"] == "COMPLETED" or str(booking["journey_date"]) < date.today().isoformat():
        return jsonify({"error": "Completed or past journeys cannot be cancelled."}), 400

    data = request.get_json(silent=True) or {}
    reason = str(data.get("reason", "Cancelled by passenger")).strip()[:250]

    if booking["payment_status"] == "PAID":
        charge, refund = calculate_cancellation(
            booking["class_code"], int(booking["num_passengers"]), float(booking["total_amount"])
        )
    else:
        charge, refund = 0.0, 0.0

    result = db.cancel_booking_atomic(booking_id, g.current_user_id, reason, charge, refund)
    updated = db.get_booking_by_id(booking_id)
    return jsonify({
        "message": f"Booking cancelled. Demo refund of INR {refund:.2f} processed.",
        "cancellation": result,
        "booking": updated,
    }), 200


@booking_bp.get("/bookings/<int:booking_id>/ticket.pdf")
@login_required
def ticket_pdf(booking_id: int):
    booking = db.get_booking_by_id(booking_id)
    if not booking:
        return jsonify({"error": "Booking not found."}), 404
    if int(booking["user_id"]) != g.current_user_id and g.current_user_role != "admin":
        return jsonify({"error": "Forbidden."}), 403
    pdf_bytes = generate_ticket_pdf(booking)
    filename = f"RailConnect_Ticket_{booking['pnr_number']}.pdf"
    return Response(
        pdf_bytes,
        mimetype="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@booking_bp.post("/bookings/<int:booking_id>/email")
@login_required
def email_ticket(booking_id: int):
    booking = db.get_booking_by_id(booking_id)
    if not booking:
        return jsonify({"error": "Booking not found."}), 404
    if int(booking["user_id"]) != g.current_user_id and g.current_user_role != "admin":
        return jsonify({"error": "Forbidden."}), 403
    data = request.get_json(silent=True) or {}
    user = db.get_user_by_id(g.current_user_id)
    to_email = str(data.get("email") or (user["email"] if user else "")).strip()
    if "@" not in to_email:
        return jsonify({"error": "Valid email address is required."}), 400
    res = send_booking_email(to_email, booking)
    return jsonify(res), 200 if res["sent"] else 500


@booking_bp.get("/pnr/<pnr_number>")
def pnr_status(pnr_number: str):
    pnr = pnr_number.strip()
    if not pnr.isdigit() or len(pnr) != 10:
        return jsonify({"error": "Please enter a valid 10-digit PNR number."}), 400
    booking = db.get_booking_by_pnr(pnr)
    if not booking:
        return jsonify({
            "error": "PNR not found in demonstration database. Try sample PNR 9876543210, 9123456789, or 9456123789.",
        }), 404
    # Strip internal payment/user secrets before public PNR view
    return jsonify({
        "pnr": {
            "pnr_number": booking["pnr_number"],
            "booking_ref": booking["booking_ref"],
            "train_number": booking["train_number"],
            "train_name": booking["train_name"],
            "from_code": booking["from_code"],
            "from_name": booking["from_name"],
            "to_code": booking["to_code"],
            "to_name": booking["to_name"],
            "departure_time": booking["departure_time"],
            "arrival_time": booking["arrival_time"],
            "journey_date": booking["journey_date"],
            "class_code": booking["class_code"],
            "quota": booking["quota"],
            "booking_status": booking["booking_status"],
            "chart_status": booking["chart_status"],
            "total_amount": booking["total_amount"],
            "passengers": [
                {
                    "name": p["name"],
                    "age": p["age"],
                    "gender": p["gender"],
                    "assigned_coach": p["assigned_coach"],
                    "assigned_berth": p["assigned_berth"],
                    "berth_type": p["berth_type"],
                    "current_status": p["current_status"],
                }
                for p in booking["passengers"]
            ],
            "is_demo": True,
        },
        "disclaimer": "Simulated demonstration PNR — NOT an official Indian Railways / IRCTC PNR.",
    }), 200


@booking_bp.get("/search-history")
@login_required
def search_history():
    return jsonify({"history": db.list_search_history(g.current_user_id)}), 200
