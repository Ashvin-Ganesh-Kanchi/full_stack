"""Payment order creation, Razorpay signature verification, simulation & failure endpoints."""

from __future__ import annotations

import secrets

from flask import Blueprint, g, jsonify, request

from backend import db
from backend.auth import login_required
from backend.services.email_service import send_booking_email
from backend.services.payment import create_payment_order, get_payment_config, verify_payment_signature

payment_bp = Blueprint("payments", __name__, url_prefix="/api/payments")


@payment_bp.get("/config")
def payment_config():
    return jsonify(get_payment_config()), 200


@payment_bp.post("/create-order")
@login_required
def create_order():
    data = request.get_json(silent=True) or {}
    booking_id = data.get("booking_id")
    idem_key = str(data.get("idempotency_key") or f"bk_{booking_id}_{g.current_user_id}").strip()

    if not booking_id:
        return jsonify({"error": "booking_id is required."}), 400
    booking = db.get_booking_by_id(int(booking_id))
    if not booking:
        return jsonify({"error": "Booking not found."}), 404
    if int(booking["user_id"]) != g.current_user_id:
        return jsonify({"error": "Forbidden."}), 403
    if booking["payment_status"] == "PAID":
        return jsonify({"error": "This booking has already been paid.", "already_paid": True, "booking": booking}), 409

    # Idempotency check to prevent duplicate payment orders
    existing = db.get_payment_by_idempotency(idem_key)
    if existing and existing.get("status") == "CREATED":
        return jsonify({
            "order": {
                "gateway": existing["gateway"],
                "order_id": existing["order_id"],
                "amount": float(existing["amount"]),
                "amount_paise": int(round(float(existing["amount"]) * 100)),
                "currency": existing["currency"],
                "key_id": get_payment_config().get("razorpay_key_id"),
                "is_simulated": existing["gateway"] == "simulated",
            },
            "booking": booking,
        }), 200

    order = create_payment_order(
        amount_inr=float(booking["total_amount"]),
        receipt=booking["booking_ref"],
        notes={"pnr": booking["pnr_number"], "booking_id": str(booking["booking_id"])},
    )
    # Unique idempotency key per attempt if previous failed
    if existing:
        idem_key = f"{idem_key}_{secrets.token_hex(3)}"

    db.create_payment_record({
        "booking_id": int(booking["booking_id"]),
        "user_id": g.current_user_id,
        "gateway": order["gateway"],
        "order_id": order["order_id"],
        "payment_method": data.get("payment_method") or "UPI",
        "amount": float(booking["total_amount"]),
        "currency": "INR",
        "status": "CREATED",
        "idempotency_key": idem_key,
    })
    return jsonify({"order": order, "booking": booking}), 201


@payment_bp.post("/verify")
@login_required
def verify():
    data = request.get_json(silent=True) or {}
    order_id = str(data.get("order_id", "")).strip()
    payment_id = str(data.get("payment_id", "")).strip()
    signature = str(data.get("signature", "")).strip()
    method = str(data.get("payment_method", "UPI")).strip()

    if not order_id:
        return jsonify({"error": "order_id is required."}), 400

    pay_row = db.get_payment_by_order(order_id)
    if not pay_row:
        return jsonify({"error": "Payment order not found."}), 404
    if int(pay_row["user_id"]) != g.current_user_id:
        return jsonify({"error": "Forbidden."}), 403

    booking = db.get_booking_by_id(int(pay_row["booking_id"]))
    if not booking:
        return jsonify({"error": "Associated booking not found."}), 404

    if booking["payment_status"] == "PAID":
        return jsonify({
            "message": "Payment already verified.",
            "already_processed": True,
            "booking": booking,
        }), 200

    gateway = pay_row["gateway"]
    if gateway == "simulated" and not payment_id:
        payment_id = f"sim_pay_{secrets.token_hex(6)}"
        signature = f"sim_sig_{secrets.token_hex(8)}"

    if not verify_payment_signature(gateway, order_id, payment_id, signature):
        db.mark_payment_failed(order_id, "Payment signature verification failed.")
        return jsonify({"error": "Payment verification failed. Please retry."}), 400

    result = db.confirm_booking_payment_atomic(
        booking_id=int(booking["booking_id"]),
        order_id=order_id,
        gateway_payment_id=payment_id,
        gateway_signature=signature,
        payment_method=method,
        raw_response={"verified": True, "gateway": gateway, "method": method},
    )
    updated_booking = db.get_booking_by_id(int(booking["booking_id"]))

    # Trigger booking confirmation email (simulated safely if SMTP is unset)
    user = db.get_user_by_id(g.current_user_id)
    email_res = None
    if user and updated_booking:
        email_res = send_booking_email(user["email"], updated_booking)

    return jsonify({
        "message": "Payment successful! Your ticket is confirmed.",
        "result": result,
        "booking": updated_booking,
        "email": email_res,
    }), 200


@payment_bp.post("/fail")
@login_required
def fail():
    data = request.get_json(silent=True) or {}
    order_id = str(data.get("order_id", "")).strip()
    reason = str(data.get("reason", "Payment declined or cancelled by user.")).strip()[:200]
    if not order_id:
        return jsonify({"error": "order_id is required."}), 400
    pay_row = db.get_payment_by_order(order_id)
    if not pay_row or int(pay_row["user_id"]) != g.current_user_id:
        return jsonify({"error": "Order not found."}), 404
    db.mark_payment_failed(order_id, reason)
    return jsonify({
        "message": "Payment failure recorded. No seats were deducted and no money was charged.",
        "reason": reason,
    }), 200
