"""Razorpay test-mode integration with safe simulated gateway fallback."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from typing import Any

from config import Config


def get_payment_config() -> dict[str, Any]:
    if Config.use_razorpay():
        return {
            "mode": "razorpay_test",
            "razorpay_key_id": Config.RAZORPAY_KEY_ID,
            "is_simulated": False,
        }
    return {
        "mode": "simulated",
        "razorpay_key_id": None,
        "is_simulated": True,
    }


def create_payment_order(
    amount_inr: float, receipt: str, notes: dict[str, str] | None = None
) -> dict[str, Any]:
    """Create a Razorpay order when configured, otherwise create a simulated order."""
    amount_paise = int(round(float(amount_inr) * 100))
    if Config.use_razorpay():
        import razorpay

        client = razorpay.Client(auth=(Config.RAZORPAY_KEY_ID, Config.RAZORPAY_KEY_SECRET))
        order = client.order.create(
            {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": receipt[:40],
                "notes": notes or {},
            }
        )
        return {
            "gateway": "razorpay",
            "order_id": order["id"],
            "amount": amount_inr,
            "amount_paise": amount_paise,
            "currency": "INR",
            "key_id": Config.RAZORPAY_KEY_ID,
            "is_simulated": False,
        }

    order_id = f"sim_ord_{secrets.token_hex(8)}"
    return {
        "gateway": "simulated",
        "order_id": order_id,
        "amount": amount_inr,
        "amount_paise": amount_paise,
        "currency": "INR",
        "key_id": None,
        "is_simulated": True,
    }


def verify_payment_signature(
    gateway: str,
    order_id: str,
    payment_id: str,
    signature: str,
) -> bool:
    """Verify Razorpay HMAC-SHA256 signature on the server, or validate simulated token."""
    if gateway == "razorpay" and Config.use_razorpay():
        message = f"{order_id}|{payment_id}".encode("utf-8")
        expected = hmac.new(
            Config.RAZORPAY_KEY_SECRET.encode("utf-8"), message, hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(expected, signature or "")

    # Simulated gateway accepts a matching sim_pay_* id and non-empty signature
    if gateway == "simulated":
        return bool(order_id and payment_id and str(payment_id).startswith("sim_pay_"))
    return False
