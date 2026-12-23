"""SMTP email confirmation sender with safe simulation mode."""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from typing import Any

from config import Config

logger = logging.getLogger("railconnect.email")


def send_booking_email(to_email: str, booking: dict[str, Any]) -> dict[str, Any]:
    """Send booking confirmation email via SMTP, or simulate cleanly if unconfigured."""
    pnr = booking.get("pnr_number", "N/A")
    train = f"{booking.get('train_number', '')} - {booking.get('train_name', '')}"
    subject = f"RailConnect India Demo Ticket Confirmed — PNR {pnr}"

    pax_lines = "\n".join(
        f"  - {p.get('name')} ({p.get('age')}/{p.get('gender')}) | Status: {p.get('current_status')}"
        for p in booking.get("passengers", [])
    )
    body = (
        f"Dear Traveller,\n\n"
        f"Your DEMONSTRATION ticket on RailConnect India is {booking.get('booking_status')}.\n"
        f"(NOTE: Simulated PNR — NOT valid for actual Indian Railways travel.)\n\n"
        f"PNR Number: {pnr}\n"
        f"Booking ID: {booking.get('booking_ref')}\n"
        f"Train: {train}\n"
        f"From: {booking.get('from_name')} ({booking.get('from_code')})\n"
        f"To: {booking.get('to_name')} ({booking.get('to_code')})\n"
        f"Journey Date: {booking.get('journey_date')}\n"
        f"Class / Quota: {booking.get('class_code')} / {booking.get('quota')}\n"
        f"Total Fare: INR {float(booking.get('total_amount', 0)):.2f}\n\n"
        f"Passengers:\n{pax_lines}\n\n"
        f"Safe travels!\nRailConnect India (Demo Platform)"
    )

    if not (Config.SMTP_HOST and Config.SMTP_USER and Config.SMTP_PASSWORD):
        logger.info("[EMAIL SIMULATED] To=%s Subject=%s\n%s", to_email, subject, body)
        return {
            "sent": True,
            "simulated": True,
            "recipient": to_email,
            "message": f"Confirmation email simulated for {to_email} (configure SMTP in .env for real delivery).",
        }

    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = Config.SMTP_FROM
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(Config.SMTP_HOST, Config.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(Config.SMTP_USER, Config.SMTP_PASSWORD)
            server.send_message(msg)
        return {
            "sent": True,
            "simulated": False,
            "recipient": to_email,
            "message": f"Confirmation email sent to {to_email}.",
        }
    except Exception as exc:
        logger.warning("SMTP send failed: %s", exc)
        return {
            "sent": False,
            "simulated": False,
            "recipient": to_email,
            "message": f"Could not send email via SMTP: {exc}",
        }
