"""Crisp Indian Railway-inspired E-Ticket PDF generator using ReportLab."""

from __future__ import annotations

import io
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


PRIMARY_BLUE = colors.HexColor("#0B3B8C")
ACCENT_ORANGE = colors.HexColor("#EA580C")
LIGHT_BG = colors.HexColor("#F1F5F9")
BORDER_GRAY = colors.HexColor("#CBD5E1")
SUCCESS_GREEN = colors.HexColor("#15803D")


def generate_ticket_pdf(booking: dict[str, Any]) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        rightMargin=16 * mm,
        leftMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
        title=f"RailConnect Ticket {booking.get('pnr_number', '')}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "RCTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.white,
        leading=22,
    )
    subtitle_style = ParagraphStyle(
        "RCSub",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#DBEAFE"),
    )
    section_style = ParagraphStyle(
        "RCSec",
        parent=styles["Heading3"],
        fontSize=10.5,
        textColor=PRIMARY_BLUE,
        spaceBefore=10,
        spaceAfter=4,
    )
    normal = ParagraphStyle(
        "RCNorm", parent=styles["Normal"], fontSize=9, textColor=colors.HexColor("#1E293B")
    )
    warn_style = ParagraphStyle(
        "RCWarn",
        parent=styles["Normal"],
        fontSize=8.5,
        textColor=colors.HexColor("#9A3412"),
        leading=11,
    )

    elements = []

    # Header Banner
    header_data = [
        [
            Paragraph("RailConnect India", title_style),
            Paragraph(
                f"<b>ELECTRONIC RESERVATION SLIP (DEMO)</b><br/>"
                f"PNR: <b>{booking.get('pnr_number', 'N/A')}</b>",
                ParagraphStyle("RCR", parent=subtitle_style, alignment=2, fontSize=10),
            ),
        ],
        [
            Paragraph("Search, Compare & Book Train Tickets Across India", subtitle_style),
            Paragraph(
                f"Booking Ref: {booking.get('booking_ref', 'N/A')}",
                ParagraphStyle("RCR2", parent=subtitle_style, alignment=2, fontSize=8.5),
            ),
        ],
    ]
    header_table = Table(header_data, colWidths=[105 * mm, 73 * mm])
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PRIMARY_BLUE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 12),
                ("TOPPADDING", (0, 0), (-1, 0), 10),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 10),
                ("LINEBELOW", (0, -1), (-1, -1), 3, ACCENT_ORANGE),
            ]
        )
    )
    elements.append(header_table)
    elements.append(Spacer(1, 6))

    # Demo Disclaimer Bar
    disc = Table(
        [[Paragraph(
            "<b>DEMONSTRATION TICKET:</b> This PNR, schedule, fare, and seat assignment are simulated "
            "for demonstration purposes on RailConnect India. NOT an official Indian Railways / IRCTC ticket.",
            warn_style,
        )]],
        colWidths=[178 * mm],
    )
    disc.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFF7ED")),
                ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#FDBA74")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(disc)
    elements.append(Spacer(1, 8))

    # Journey Summary Grid
    elements.append(Paragraph("Journey & Train Details", section_style))
    status_color = "#15803D" if booking.get("booking_status") == "CONFIRMED" else "#C2410C"
    journey_data = [
        ["Train No. / Name", f"{booking.get('train_number', '')} - {booking.get('train_name', '')}",
         "Booking Status", Paragraph(f"<font color='{status_color}'><b>{booking.get('booking_status', '')}</b></font>", normal)],
        ["Boarding From", f"{booking.get('from_name', '')} ({booking.get('from_code', '')})",
         "Departure", f"{booking.get('departure_time', '--')}"],
        ["Destination To", f"{booking.get('to_name', '')} ({booking.get('to_code', '')})",
         "Arrival", f"{booking.get('arrival_time', '--')}"],
        ["Journey Date", str(booking.get("journey_date", "")),
         "Class / Quota", f"{booking.get('class_code', '')} / {booking.get('quota', 'General')}"],
        ["Chart Status", booking.get("chart_status", "Chart Not Prepared"),
         "Payment Status", booking.get("payment_status", "PAID")],
    ]
    j_table = Table(journey_data, colWidths=[34 * mm, 66 * mm, 32 * mm, 46 * mm])
    j_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), LIGHT_BG),
                ("BACKGROUND", (2, 0), (2, -1), LIGHT_BG),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
                ("FONTSIZE", (0, 0), (-1, -1), 8.8),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#334155")),
                ("TEXTCOLOR", (2, 0), (2, -1), colors.HexColor("#334155")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(j_table)

    # Passenger Table
    elements.append(Paragraph("Passenger Details", section_style))
    pax_rows = [["#", "Passenger Name", "Age / Gender", "Berth Pref", "Coach / Berth", "Current Status"]]
    for idx, p in enumerate(booking.get("passengers", []), start=1):
        coach = p.get("assigned_coach") or "-"
        berth = p.get("assigned_berth") or "-"
        pax_rows.append([
            str(idx),
            p.get("name", ""),
            f"{p.get('age', '')} / {p.get('gender', '')}",
            p.get("berth_preference", "No Preference"),
            f"{coach} / {berth}",
            p.get("current_status", "PENDING"),
        ])
    p_table = Table(pax_rows, colWidths=[10 * mm, 48 * mm, 28 * mm, 32 * mm, 28 * mm, 32 * mm])
    p_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), PRIMARY_BLUE),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.6),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, LIGHT_BG]),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(p_table)

    # Fare Breakdown
    elements.append(Paragraph("Fare Summary (INR)", section_style))
    fare_rows = [
        ["Base Ticket Fare", f"INR {float(booking.get('base_fare_total', 0)):.2f}"],
        ["Reservation Charges", f"INR {float(booking.get('reservation_charge_total', 0)):.2f}"],
        ["Superfast Charges", f"INR {float(booking.get('superfast_charge_total', 0)):.2f}"],
        ["Quota / Tatkal Charges", f"INR {float(booking.get('quota_charge_total', 0)):.2f}"],
        ["GST / Taxes", f"INR {float(booking.get('tax_amount', 0)):.2f}"],
        ["Discount (Demo Concession)", f"- INR {float(booking.get('discount_amount', 0)):.2f}"],
        ["TOTAL PAYABLE AMOUNT", f"INR {float(booking.get('total_amount', 0)):.2f}"],
    ]
    f_table = Table(fare_rows, colWidths=[128 * mm, 50 * mm])
    f_table.setStyle(
        TableStyle(
            [
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("BACKGROUND", (0, -1), (-1, -1), colors.HexColor("#EFF6FF")),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, -1), (-1, -1), PRIMARY_BLUE),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(f_table)

    elements.append(Spacer(1, 14))
    footer_text = (
        "RailConnect India • Customer Helpline (Demo): 1800-000-0139 • support@railconnect.demo<br/>"
        "Generated electronically. Valid only as a demonstration reservation slip."
    )
    elements.append(
        Paragraph(
            footer_text,
            ParagraphStyle("RCFoot", parent=normal, fontSize=7.8, textColor=colors.HexColor("#64748B"), alignment=1),
        )
    )

    doc.build(elements)
    return buf.getvalue()
