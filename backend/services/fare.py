"""Authoritative server-side fare, quota, cancellation, and availability calculations."""

from __future__ import annotations

from typing import Any

CANCELLATION_FEE_PER_PAX = {
    "1A": 240.0,
    "EC": 240.0,
    "2A": 200.0,
    "3A": 180.0,
    "3E": 180.0,
    "CC": 180.0,
    "SL": 120.0,
    "2S": 60.0,
}

TATKAL_SURCHARGE = {
    "1A": 500.0,
    "EC": 400.0,
    "2A": 400.0,
    "3A": 300.0,
    "3E": 300.0,
    "CC": 200.0,
    "SL": 150.0,
    "2S": 60.0,
}


def compute_availability_status(
    available_seats: int, rac_seats: int, waitlist_count: int, has_rac: bool = True
) -> str:
    if available_seats > 15:
        return "AVAILABLE"
    if available_seats > 0:
        return "LIMITED"
    if has_rac and rac_seats > 0:
        return "RAC"
    if waitlist_count < 60:
        return "WL"
    return "NOT_AVAILABLE"


def format_availability_label(row: dict[str, Any], has_rac: bool = True) -> str:
    avail = int(row.get("available_seats", 0))
    rac = int(row.get("rac_seats", 0))
    wl = int(row.get("waitlist_count", 0))
    if avail > 0:
        return f"AVL {avail}"
    if has_rac and rac > 0:
        return f"RAC {13 - rac if rac <= 12 else rac}"
    if wl < 60:
        return f"WL {max(1, wl)}"
    return "NOT AVAILABLE"


def calculate_fare(
    class_row: dict[str, Any],
    passengers: list[dict[str, Any]] | None = None,
    num_passengers: int = 1,
    quota: str = "General",
    distance_ratio: float = 1.0,
) -> dict[str, Any]:
    """Calculate itemized booking fare on the server (never trust client totals)."""
    ratio = max(0.25, min(1.0, float(distance_ratio)))
    pax_list = passengers or []
    count = len(pax_list) if pax_list else max(1, min(6, int(num_passengers)))

    base_unit = round(float(class_row["base_fare"]) * ratio, 2)
    res_unit = float(class_row.get("reservation_charge", 40.0))
    sf_unit = float(class_row.get("superfast_charge", 30.0))
    gst_pct = float(class_row.get("gst_percent", 5.0))
    class_code = class_row["class_code"]

    base_total = round(base_unit * count, 2)
    res_total = round(res_unit * count, 2)
    sf_total = round(sf_unit * count, 2)

    quota_charge = 0.0
    if quota == "Tatkal":
        quota_charge = round(TATKAL_SURCHARGE.get(class_code, 200.0) * count, 2)

    # Demo Senior Citizen / promotional concession indicator (clearly labelled demo)
    discount = 0.0
    if pax_list:
        for p in pax_list:
            age = int(p.get("age", 30))
            gender = str(p.get("gender", ""))
            is_sc = bool(p.get("is_senior_citizen")) or (
                (gender == "Female" and age >= 58) or (gender != "Female" and age >= 60)
            )
            if is_sc and quota in ("Senior Citizen", "General"):
                # Subtle simulated concession notice (e.g., 15% demo discount for Senior Citizen quota)
                if quota == "Senior Citizen":
                    discount += round(base_unit * 0.15, 2)
    elif quota == "Senior Citizen":
        discount = round(base_total * 0.15, 2)

    discount = round(discount, 2)
    subtotal_taxable = max(0.0, base_total + res_total + sf_total + quota_charge - discount)
    tax_amount = round(subtotal_taxable * (gst_pct / 100.0), 2)
    total_amount = round(subtotal_taxable + tax_amount, 2)

    per_pax_share = round(total_amount / count, 2) if count else total_amount

    return {
        "class_code": class_code,
        "quota": quota,
        "num_passengers": count,
        "base_fare_unit": base_unit,
        "base_fare_total": base_total,
        "reservation_charge_total": res_total,
        "superfast_charge_total": sf_total,
        "quota_charge_total": quota_charge,
        "gst_percent": gst_pct,
        "tax_amount": tax_amount,
        "discount_amount": discount,
        "convenience_fee": 0.0,
        "total_amount": total_amount,
        "per_passenger_fare": per_pax_share,
    }


def calculate_cancellation(
    class_code: str, num_passengers: int, total_amount: float
) -> tuple[float, float]:
    """Return (cancellation_charge, refund_amount)."""
    fee_per_pax = CANCELLATION_FEE_PER_PAX.get(class_code, 180.0)
    charge = round(min(float(total_amount), fee_per_pax * max(1, int(num_passengers))), 2)
    refund = round(max(0.0, float(total_amount) - charge), 2)
    return charge, refund
