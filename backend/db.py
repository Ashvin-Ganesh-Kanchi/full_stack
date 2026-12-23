"""Database abstraction layer for RailConnect India.

Primary backend: Supabase (PostgreSQL) via `supabase-py` + atomic RPC functions.
Local preview fallback: SQLite (identical 12-table normalized schema) when
`SUPABASE_URL` / `SUPABASE_KEY` are not yet configured in `.env`.
"""

from __future__ import annotations

import hashlib
import json
import random
import sqlite3
import string
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from backend.auth import hash_password
from backend.seed_data import CLASS_CATALOG, STATIONS, TRAINS
from backend.services.fare import compute_availability_status
from config import Config

_SQLITE_READY = False
_SUPABASE_CLIENT = None


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def today_str() -> str:
    return date.today().isoformat()


def generate_pnr() -> str:
    """Generate a clearly simulated 10-digit PNR number starting with '9'."""
    return "9" + "".join(random.choices(string.digits, k=9))


def generate_booking_ref() -> str:
    return "RC" + "".join(random.choices(string.ascii_uppercase + string.digits, k=8))


def _seeded_availability(train_no: str, class_code: str, journey_date: str, total: int, has_rac: bool) -> dict[str, Any]:
    """Deterministic realistic availability across dates so UI showcases Green/Orange/Red/Grey."""
    digest = int(hashlib.md5(f"{train_no}:{class_code}:{journey_date}".encode()).hexdigest()[:8], 16)
    bucket = digest % 10
    if bucket <= 5:
        avail = max(16, int(total * (0.28 + (digest % 45) / 100.0)))
        avail = min(avail, total)
        rac = 12 if has_rac else 0
        wl = 0
    elif bucket <= 7:
        avail = max(1, min(14, (digest % 14) + 1))
        rac = 12 if has_rac else 0
        wl = 0
    elif bucket == 8 and has_rac:
        avail = 0
        rac = max(1, (digest % 10) + 1)
        wl = 0
    else:
        avail = 0
        rac = 0
        wl = (digest % 18) + 2
    return {
        "total_seats": total,
        "available_seats": avail,
        "rac_seats": rac,
        "waitlist_count": wl,
        "status": compute_availability_status(avail, rac, wl, has_rac),
    }


def _get_supabase():
    global _SUPABASE_CLIENT
    if _SUPABASE_CLIENT is None:
        from supabase import create_client

        if not Config.SUPABASE_URL or not Config.SUPABASE_KEY:
            raise RuntimeError(
                "DB_MODE=supabase requires SUPABASE_URL and SUPABASE_KEY in .env"
            )
        _SUPABASE_CLIENT = create_client(Config.SUPABASE_URL, Config.SUPABASE_KEY)
    return _SUPABASE_CLIENT


def _sqlite_conn() -> sqlite3.Connection:
    path = Path(Config.SQLITE_PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_db() -> None:
    """Ensure local SQLite preview schema & seed data exist when not using Supabase."""
    global _SQLITE_READY
    if Config.use_supabase():
        # Verify client creation lazily on first query / health check
        return
    if _SQLITE_READY:
        return
    with _sqlite_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                mobile TEXT NOT NULL UNIQUE,
                dob TEXT,
                gender TEXT,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                reset_token TEXT,
                reset_expires TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS admins (
                admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
                employee_code TEXT NOT NULL UNIQUE,
                department TEXT NOT NULL DEFAULT 'Operations',
                permissions TEXT NOT NULL DEFAULT '["trains","stations","fares","bookings","analytics"]',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS stations (
                station_id INTEGER PRIMARY KEY AUTOINCREMENT,
                station_code TEXT NOT NULL UNIQUE,
                station_name TEXT NOT NULL,
                city TEXT NOT NULL,
                state TEXT NOT NULL,
                zone TEXT NOT NULL DEFAULT 'IR',
                platforms INTEGER NOT NULL DEFAULT 6,
                latitude REAL,
                longitude REAL,
                is_major INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS trains (
                train_id INTEGER PRIMARY KEY AUTOINCREMENT,
                train_number TEXT NOT NULL UNIQUE,
                train_name TEXT NOT NULL,
                train_type TEXT NOT NULL DEFAULT 'Superfast',
                source_station_id INTEGER NOT NULL REFERENCES stations(station_id),
                destination_station_id INTEGER NOT NULL REFERENCES stations(station_id),
                departure_time TEXT NOT NULL,
                arrival_time TEXT NOT NULL,
                duration_minutes INTEGER NOT NULL,
                distance_km INTEGER NOT NULL,
                running_days TEXT NOT NULL DEFAULT 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
                is_featured INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS train_routes (
                route_id INTEGER PRIMARY KEY AUTOINCREMENT,
                train_id INTEGER NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
                station_id INTEGER NOT NULL REFERENCES stations(station_id),
                stop_sequence INTEGER NOT NULL,
                arrival_time TEXT,
                departure_time TEXT,
                halt_minutes INTEGER NOT NULL DEFAULT 0,
                day_number INTEGER NOT NULL DEFAULT 1,
                distance_from_source_km INTEGER NOT NULL DEFAULT 0,
                platform_no INTEGER NOT NULL DEFAULT 1,
                UNIQUE (train_id, stop_sequence),
                UNIQUE (train_id, station_id)
            );
            CREATE TABLE IF NOT EXISTS train_schedules (
                schedule_id INTEGER PRIMARY KEY AUTOINCREMENT,
                train_id INTEGER NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
                journey_date TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'On Time',
                chart_prepared INTEGER NOT NULL DEFAULT 0,
                delay_minutes INTEGER NOT NULL DEFAULT 0,
                remarks TEXT,
                UNIQUE (train_id, journey_date)
            );
            CREATE TABLE IF NOT EXISTS travel_classes (
                class_id INTEGER PRIMARY KEY AUTOINCREMENT,
                train_id INTEGER NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
                class_code TEXT NOT NULL,
                class_name TEXT NOT NULL,
                coach_prefix TEXT NOT NULL,
                num_coaches INTEGER NOT NULL DEFAULT 2,
                seats_per_coach INTEGER NOT NULL DEFAULT 64,
                base_fare REAL NOT NULL,
                fare_per_km REAL NOT NULL DEFAULT 1.0,
                reservation_charge REAL NOT NULL DEFAULT 40.0,
                superfast_charge REAL NOT NULL DEFAULT 30.0,
                gst_percent REAL NOT NULL DEFAULT 5.0,
                has_rac INTEGER NOT NULL DEFAULT 1,
                UNIQUE (train_id, class_code)
            );
            CREATE TABLE IF NOT EXISTS seat_availability (
                availability_id INTEGER PRIMARY KEY AUTOINCREMENT,
                train_id INTEGER NOT NULL REFERENCES trains(train_id) ON DELETE CASCADE,
                class_code TEXT NOT NULL,
                journey_date TEXT NOT NULL,
                total_seats INTEGER NOT NULL,
                available_seats INTEGER NOT NULL,
                rac_seats INTEGER NOT NULL DEFAULT 0,
                waitlist_count INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'AVAILABLE',
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (train_id, class_code, journey_date)
            );
            CREATE TABLE IF NOT EXISTS bookings (
                booking_id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_ref TEXT NOT NULL UNIQUE,
                pnr_number TEXT NOT NULL UNIQUE,
                user_id INTEGER NOT NULL REFERENCES users(user_id),
                train_id INTEGER NOT NULL REFERENCES trains(train_id),
                from_station_id INTEGER NOT NULL REFERENCES stations(station_id),
                to_station_id INTEGER NOT NULL REFERENCES stations(station_id),
                journey_date TEXT NOT NULL,
                class_code TEXT NOT NULL,
                quota TEXT NOT NULL DEFAULT 'General',
                num_passengers INTEGER NOT NULL,
                base_fare_total REAL NOT NULL DEFAULT 0,
                reservation_charge_total REAL NOT NULL DEFAULT 0,
                superfast_charge_total REAL NOT NULL DEFAULT 0,
                quota_charge_total REAL NOT NULL DEFAULT 0,
                tax_amount REAL NOT NULL DEFAULT 0,
                discount_amount REAL NOT NULL DEFAULT 0,
                total_amount REAL NOT NULL DEFAULT 0,
                booking_status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
                payment_status TEXT NOT NULL DEFAULT 'PENDING',
                chart_status TEXT NOT NULL DEFAULT 'Chart Not Prepared',
                is_demo INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS passengers (
                passenger_id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_id INTEGER NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                age INTEGER NOT NULL,
                gender TEXT NOT NULL,
                berth_preference TEXT NOT NULL DEFAULT 'No Preference',
                is_senior_citizen INTEGER NOT NULL DEFAULT 0,
                assigned_coach TEXT,
                assigned_berth TEXT,
                berth_type TEXT,
                current_status TEXT NOT NULL DEFAULT 'PENDING',
                fare_share REAL NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS payments (
                payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_id INTEGER NOT NULL REFERENCES bookings(booking_id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(user_id),
                gateway TEXT NOT NULL DEFAULT 'simulated',
                order_id TEXT NOT NULL UNIQUE,
                gateway_payment_id TEXT,
                gateway_signature TEXT,
                payment_method TEXT,
                amount REAL NOT NULL,
                currency TEXT NOT NULL DEFAULT 'INR',
                status TEXT NOT NULL DEFAULT 'CREATED',
                idempotency_key TEXT NOT NULL UNIQUE,
                failure_reason TEXT,
                raw_response TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS cancellations (
                cancellation_id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(booking_id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users(user_id),
                reason TEXT,
                cancellation_charge REAL NOT NULL DEFAULT 0,
                refund_amount REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'PROCESSED',
                admin_remarks TEXT,
                cancelled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                processed_at TEXT
            );
            CREATE TABLE IF NOT EXISTS search_history (
                history_id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                from_code TEXT NOT NULL,
                to_code TEXT NOT NULL,
                journey_date TEXT NOT NULL,
                class_code TEXT,
                quota TEXT,
                passengers INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS support_tickets (
                ticket_id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                mobile TEXT,
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'OPEN',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        # Seed only if stations table is empty
        cnt = conn.execute("SELECT COUNT(*) FROM stations").fetchone()[0]
        if cnt == 0:
            _seed_sqlite(conn)
    _SQLITE_READY = True


def _seed_sqlite(conn: sqlite3.Connection) -> None:
    station_ids: dict[str, int] = {}
    for code, name, city, state, zone, plats, lat, lng, is_major in STATIONS:
        cur = conn.execute(
            """INSERT INTO stations (station_code, station_name, city, state, zone, platforms, latitude, longitude, is_major)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (code, name, city, state, zone, plats, lat, lng, 1 if is_major else 0),
        )
        station_ids[code] = int(cur.lastrowid)

    # Demo Admin + Demo User
    admin_cur = conn.execute(
        """INSERT INTO users (full_name, email, mobile, dob, gender, password_hash, role)
           VALUES (?, ?, ?, ?, ?, ?, 'admin')""",
        ("Arjun Admin", "admin@railconnect.demo", "9000000001", "1990-05-15", "Male", hash_password("Admin@123")),
    )
    admin_uid = int(admin_cur.lastrowid)
    conn.execute(
        "INSERT INTO admins (user_id, employee_code, department) VALUES (?, ?, ?)",
        (admin_uid, "RC-EMP-001", "Central Operations"),
    )

    user_cur = conn.execute(
        """INSERT INTO users (full_name, email, mobile, dob, gender, password_hash, role)
           VALUES (?, ?, ?, ?, ?, ?, 'user')""",
        ("Priya Sharma", "priya@railconnect.demo", "9876543210", "1996-08-22", "Female", hash_password("User@123")),
    )
    demo_uid = int(user_cur.lastrowid)

    train_ids: dict[str, int] = {}
    today = date.today()
    dates = [(today + timedelta(days=i)).isoformat() for i in range(0, 14)]

    for t in TRAINS:
        tcur = conn.execute(
            """INSERT INTO trains
               (train_number, train_name, train_type, source_station_id, destination_station_id,
                departure_time, arrival_time, duration_minutes, distance_km, running_days, is_featured, is_active)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)""",
            (
                t["train_number"], t["train_name"], t["train_type"],
                station_ids[t["source"]], station_ids[t["dest"]],
                t["dep"], t["arr"], t["duration_min"], t["distance_km"],
                t["running_days"], 1 if t.get("is_featured") else 0,
            ),
        )
        tid = int(tcur.lastrowid)
        train_ids[t["train_number"]] = tid

        for seq, (scode, arr, dep, halt, day_no, dist, plat) in enumerate(t["stops"], start=1):
            conn.execute(
                """INSERT INTO train_routes
                   (train_id, station_id, stop_sequence, arrival_time, departure_time, halt_minutes, day_number, distance_from_source_km, platform_no)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (tid, station_ids[scode], seq, arr, dep, halt, day_no, dist, plat),
            )

        for ccode, n_coaches, base_fare in t["classes"]:
            meta = CLASS_CATALOG[ccode]
            total = n_coaches * meta["seats_per_coach"]
            conn.execute(
                """INSERT INTO travel_classes
                   (train_id, class_code, class_name, coach_prefix, num_coaches, seats_per_coach,
                    base_fare, fare_per_km, reservation_charge, superfast_charge, gst_percent, has_rac)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    tid, ccode, meta["name"], meta["prefix"], n_coaches, meta["seats_per_coach"],
                    float(base_fare), round(base_fare / max(1, t["distance_km"]), 2),
                    meta["res"], meta["sf"], meta["gst"], 1 if meta["has_rac"] else 0,
                ),
            )
            for jdate in dates:
                av = _seeded_availability(t["train_number"], ccode, jdate, total, meta["has_rac"])
                conn.execute(
                    """INSERT INTO seat_availability
                       (train_id, class_code, journey_date, total_seats, available_seats, rac_seats, waitlist_count, status)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (tid, ccode, jdate, av["total_seats"], av["available_seats"], av["rac_seats"], av["waitlist_count"], av["status"]),
                )

    # Seed 3 sample bookings with well-known demo PNRs (Upcoming, Completed, Cancelled)
    upcoming_date = (today + timedelta(days=5)).isoformat()
    completed_date = (today - timedelta(days=8)).isoformat()
    cancelled_date = (today + timedelta(days=10)).isoformat()

    sample_bookings = [
        ("RCDEMO0001", "9876543210", train_ids["20607"], station_ids["MAS"], station_ids["SBC"],
         upcoming_date, "CC", "General", 2, 1840.0, 80.0, 90.0, 0.0, 100.5, 0.0, 2110.5,
         "CONFIRMED", "PAID", "Chart Not Prepared",
         [("Priya Sharma", 30, "Female", "Lower Berth", 0, "C3", "18", "Lower Berth", "CNF/C3/18", 1055.25),
          ("Rahul Sharma", 32, "Male", "No Preference", 0, "C3", "19", "Middle Berth", "CNF/C3/19", 1055.25)]),
        ("RCDEMO0002", "9123456789", train_ids["12952"], station_ids["NDLS"], station_ids["MMCT"],
         completed_date, "3A", "General", 1, 2045.0, 40.0, 45.0, 0.0, 106.5, 0.0, 2236.5,
         "COMPLETED", "PAID", "Chart Prepared",
         [("Priya Sharma", 30, "Female", "Side Lower", 0, "B4", "31", "Side Lower", "CNF/B4/31", 2236.5)]),
        ("RCDEMO0003", "9456123789", train_ids["12621"], station_ids["MAS"], station_ids["NDLS"],
         cancelled_date, "2A", "General", 1, 3095.0, 50.0, 45.0, 0.0, 159.5, 0.0, 3349.5,
         "CANCELLED", "REFUNDED", "Chart Not Prepared",
         [("Priya Sharma", 30, "Female", "Upper Berth", 0, "A1", "12", "Upper Berth", "CAN", 3349.5)]),
    ]
    for sb in sample_bookings:
        bcur = conn.execute(
            """INSERT INTO bookings
               (booking_ref, pnr_number, user_id, train_id, from_station_id, to_station_id,
                journey_date, class_code, quota, num_passengers, base_fare_total, reservation_charge_total,
                superfast_charge_total, quota_charge_total, tax_amount, discount_amount, total_amount,
                booking_status, payment_status, chart_status, is_demo)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)""",
            (sb[0], sb[1], demo_uid, sb[2], sb[3], sb[4], sb[5], sb[6], sb[7], sb[8],
             sb[9], sb[10], sb[11], sb[12], sb[13], sb[14], sb[15], sb[16], sb[17], sb[18]),
        )
        bid = int(bcur.lastrowid)
        for p in sb[19]:
            conn.execute(
                """INSERT INTO passengers
                   (booking_id, name, age, gender, berth_preference, is_senior_citizen,
                    assigned_coach, assigned_berth, berth_type, current_status, fare_share)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (bid, *p),
            )
        pstatus = "REFUNDED" if sb[16] == "CANCELLED" else "PAID"
        conn.execute(
            """INSERT INTO payments (booking_id, user_id, gateway, order_id, gateway_payment_id, payment_method, amount, status, idempotency_key)
               VALUES (?, ?, 'simulated', ?, ?, 'UPI', ?, ?, ?)""",
            (bid, demo_uid, f"sim_ord_{sb[0]}", f"sim_pay_{sb[0]}", sb[15], pstatus, f"seed-{sb[0]}"),
        )
        if sb[16] == "CANCELLED":
            conn.execute(
                """INSERT INTO cancellations (booking_id, user_id, reason, cancellation_charge, refund_amount, status, processed_at)
                   VALUES (?, ?, 'Plans changed', 200.0, ?, 'PROCESSED', ?)""",
                (bid, demo_uid, round(sb[15] - 200.0, 2), now_iso()),
            )


def get_db_status() -> dict[str, Any]:
    if Config.use_supabase():
        try:
            sb = _get_supabase()
            sb.table("stations").select("station_id").limit(1).execute()
            return {"mode": "supabase", "connected": True, "label": "Supabase PostgreSQL"}
        except Exception as exc:
            return {"mode": "supabase", "connected": False, "label": "Supabase (Connection Error)", "error": str(exc)}
    init_db()
    return {
        "mode": "sqlite_demo",
        "connected": True,
        "label": "Local Demo SQLite (Set SUPABASE_URL & SUPABASE_KEY in .env for Supabase)",
    }


# ---------------------------------------------------------------------------
# Generic row helper utilities
# ---------------------------------------------------------------------------
def _rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]


def _bool(v: Any) -> bool:
    return bool(v) if not isinstance(v, str) else v.lower() in ("true", "1", "yes")


# ---------------------------------------------------------------------------
# USERS
# ---------------------------------------------------------------------------
def find_user_by_identifier(identifier: str) -> dict[str, Any] | None:
    ident = identifier.strip().lower()
    if Config.use_supabase():
        sb = _get_supabase()
        r = sb.table("users").select("*").eq("email", ident).limit(1).execute()
        if r.data:
            return r.data[0]
        r = sb.table("users").select("*").eq("mobile", identifier.strip()).limit(1).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE LOWER(email) = ? OR mobile = ? LIMIT 1",
            (ident, identifier.strip()),
        ).fetchone()
        return dict(row) if row else None


def get_user_by_id(user_id: int) -> dict[str, Any] | None:
    if Config.use_supabase():
        r = _get_supabase().table("users").select("*").eq("user_id", user_id).limit(1).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return dict(row) if row else None


def create_user(data: dict[str, Any]) -> dict[str, Any]:
    payload = {
        "full_name": data["full_name"].strip(),
        "email": data["email"].strip().lower(),
        "mobile": data["mobile"].strip(),
        "dob": data.get("dob") or None,
        "gender": data.get("gender") or "Prefer not to say",
        "password_hash": data["password_hash"],
        "role": data.get("role", "user"),
    }
    if Config.use_supabase():
        r = _get_supabase().table("users").insert(payload).execute()
        return r.data[0]
    init_db()
    with _sqlite_conn() as conn:
        cur = conn.execute(
            """INSERT INTO users (full_name, email, mobile, dob, gender, password_hash, role)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (payload["full_name"], payload["email"], payload["mobile"],
             payload["dob"], payload["gender"], payload["password_hash"], payload["role"]),
        )
        return dict(conn.execute("SELECT * FROM users WHERE user_id = ?", (cur.lastrowid,)).fetchone())


def update_user(user_id: int, fields: dict[str, Any]) -> dict[str, Any] | None:
    allowed = {"full_name", "mobile", "dob", "gender", "password_hash", "reset_token", "reset_expires"}
    clean = {k: v for k, v in fields.items() if k in allowed}
    clean["updated_at"] = now_iso()
    if Config.use_supabase():
        r = _get_supabase().table("users").update(clean).eq("user_id", user_id).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        cols = ", ".join(f"{k} = ?" for k in clean)
        conn.execute(f"UPDATE users SET {cols} WHERE user_id = ?", (*clean.values(), user_id))
        row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return dict(row) if row else None


def list_users() -> list[dict[str, Any]]:
    if Config.use_supabase():
        r = _get_supabase().table("users").select(
            "user_id,full_name,email,mobile,dob,gender,role,created_at"
        ).order("created_at", desc=True).execute()
        return r.data or []
    init_db()
    with _sqlite_conn() as conn:
        return _rows_to_dicts(conn.execute(
            "SELECT user_id,full_name,email,mobile,dob,gender,role,created_at FROM users ORDER BY created_at DESC"
        ).fetchall())


# ---------------------------------------------------------------------------
# STATIONS
# ---------------------------------------------------------------------------
def list_stations(query: str = "") -> list[dict[str, Any]]:
    q = query.strip().lower()
    if Config.use_supabase():
        sb = _get_supabase()
        r = sb.table("stations").select("*").order("is_major", desc=True).order("station_name").execute()
        rows = r.data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            rows = _rows_to_dicts(
                conn.execute("SELECT * FROM stations ORDER BY is_major DESC, station_name ASC").fetchall()
            )
    if q:
        rows = [
            s for s in rows
            if q in s["station_code"].lower()
            or q in s["station_name"].lower()
            or q in s["city"].lower()
            or q in s["state"].lower()
        ]
    for s in rows:
        s["is_major"] = _bool(s.get("is_major"))
    return rows


def get_station_by_code(code: str) -> dict[str, Any] | None:
    c = code.strip().upper()
    if Config.use_supabase():
        r = _get_supabase().table("stations").select("*").eq("station_code", c).limit(1).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM stations WHERE UPPER(station_code) = ?", (c,)).fetchone()
        return dict(row) if row else None


def get_station_by_id(station_id: int) -> dict[str, Any] | None:
    if Config.use_supabase():
        r = _get_supabase().table("stations").select("*").eq("station_id", station_id).limit(1).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM stations WHERE station_id = ?", (station_id,)).fetchone()
        return dict(row) if row else None


def create_station(data: dict[str, Any]) -> dict[str, Any]:
    payload = {
        "station_code": data["station_code"].strip().upper(),
        "station_name": data["station_name"].strip(),
        "city": data["city"].strip(),
        "state": data["state"].strip(),
        "zone": (data.get("zone") or "IR").strip().upper(),
        "platforms": int(data.get("platforms") or 4),
        "latitude": float(data["latitude"]) if data.get("latitude") not in (None, "") else None,
        "longitude": float(data["longitude"]) if data.get("longitude") not in (None, "") else None,
        "is_major": bool(data.get("is_major", False)),
    }
    if Config.use_supabase():
        r = _get_supabase().table("stations").insert(payload).execute()
        return r.data[0]
    init_db()
    with _sqlite_conn() as conn:
        cur = conn.execute(
            """INSERT INTO stations (station_code, station_name, city, state, zone, platforms, latitude, longitude, is_major)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (payload["station_code"], payload["station_name"], payload["city"], payload["state"],
             payload["zone"], payload["platforms"], payload["latitude"], payload["longitude"],
             1 if payload["is_major"] else 0),
        )
        return dict(conn.execute("SELECT * FROM stations WHERE station_id = ?", (cur.lastrowid,)).fetchone())


def update_station(station_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
    allowed = {"station_code", "station_name", "city", "state", "zone", "platforms", "latitude", "longitude", "is_major"}
    clean = {}
    for k, v in data.items():
        if k in allowed:
            if k == "station_code":
                clean[k] = str(v).strip().upper()
            elif k == "platforms":
                clean[k] = int(v)
            elif k in ("latitude", "longitude"):
                clean[k] = float(v) if v not in (None, "") else None
            elif k == "is_major":
                clean[k] = bool(v) if Config.use_supabase() else (1 if v else 0)
            else:
                clean[k] = v
    if not clean:
        return get_station_by_id(station_id)
    if Config.use_supabase():
        r = _get_supabase().table("stations").update(clean).eq("station_id", station_id).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        cols = ", ".join(f"{k} = ?" for k in clean)
        conn.execute(f"UPDATE stations SET {cols} WHERE station_id = ?", (*clean.values(), station_id))
        row = conn.execute("SELECT * FROM stations WHERE station_id = ?", (station_id,)).fetchone()
        return dict(row) if row else None


def delete_station(station_id: int) -> None:
    if Config.use_supabase():
        _get_supabase().table("stations").delete().eq("station_id", station_id).execute()
        return
    init_db()
    with _sqlite_conn() as conn:
        conn.execute("DELETE FROM stations WHERE station_id = ?", (station_id,))


# ---------------------------------------------------------------------------
# TRAINS, ROUTES, CLASSES & AVAILABILITY
# ---------------------------------------------------------------------------
def _all_stations_map() -> dict[int, dict[str, Any]]:
    return {int(s["station_id"]): s for s in list_stations()}


def get_train_classes(train_id: int) -> list[dict[str, Any]]:
    if Config.use_supabase():
        r = _get_supabase().table("travel_classes").select("*").eq("train_id", train_id).execute()
        rows = r.data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            rows = _rows_to_dicts(conn.execute("SELECT * FROM travel_classes WHERE train_id = ?", (train_id,)).fetchall())
    order = {"1A": 1, "EC": 2, "2A": 3, "3A": 4, "3E": 5, "CC": 6, "SL": 7, "2S": 8}
    for r in rows:
        r["has_rac"] = _bool(r.get("has_rac", True))
        r["base_fare"] = float(r["base_fare"])
        r["reservation_charge"] = float(r["reservation_charge"])
        r["superfast_charge"] = float(r["superfast_charge"])
        r["gst_percent"] = float(r["gst_percent"])
    rows.sort(key=lambda x: order.get(x["class_code"], 99))
    return rows


def get_train_route_stops(train_id: int) -> list[dict[str, Any]]:
    smap = _all_stations_map()
    if Config.use_supabase():
        r = _get_supabase().table("train_routes").select("*").eq("train_id", train_id).order("stop_sequence").execute()
        rows = r.data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            rows = _rows_to_dicts(
                conn.execute("SELECT * FROM train_routes WHERE train_id = ? ORDER BY stop_sequence ASC", (train_id,)).fetchall()
            )
    for row in rows:
        st = smap.get(int(row["station_id"]), {})
        row["station_code"] = st.get("station_code", "")
        row["station_name"] = st.get("station_name", "")
        row["city"] = st.get("city", "")
        row["latitude"] = st.get("latitude")
        row["longitude"] = st.get("longitude")
    return rows


def ensure_availability(train_id: int, train_number: str, class_row: dict[str, Any], journey_date: str) -> dict[str, Any]:
    class_code = class_row["class_code"]
    if Config.use_supabase():
        sb = _get_supabase()
        r = sb.table("seat_availability").select("*").eq("train_id", train_id).eq("class_code", class_code).eq("journey_date", journey_date).limit(1).execute()
        if r.data:
            return r.data[0]
        total = int(class_row["num_coaches"]) * int(class_row["seats_per_coach"])
        av = _seeded_availability(train_number, class_code, journey_date, total, _bool(class_row.get("has_rac")))
        payload = {"train_id": train_id, "class_code": class_code, "journey_date": journey_date, **av}
        ins = sb.table("seat_availability").upsert(payload, on_conflict="train_id,class_code,journey_date").execute()
        return ins.data[0] if ins.data else payload

    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute(
            "SELECT * FROM seat_availability WHERE train_id = ? AND class_code = ? AND journey_date = ?",
            (train_id, class_code, journey_date),
        ).fetchone()
        if row:
            return dict(row)
        total = int(class_row["num_coaches"]) * int(class_row["seats_per_coach"])
        av = _seeded_availability(train_number, class_code, journey_date, total, _bool(class_row.get("has_rac")))
        conn.execute(
            """INSERT OR IGNORE INTO seat_availability
               (train_id, class_code, journey_date, total_seats, available_seats, rac_seats, waitlist_count, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (train_id, class_code, journey_date, av["total_seats"], av["available_seats"], av["rac_seats"], av["waitlist_count"], av["status"]),
        )
        return dict(conn.execute(
            "SELECT * FROM seat_availability WHERE train_id = ? AND class_code = ? AND journey_date = ?",
            (train_id, class_code, journey_date),
        ).fetchone())


def list_trains(include_inactive: bool = False) -> list[dict[str, Any]]:
    smap = _all_stations_map()
    if Config.use_supabase():
        q = _get_supabase().table("trains").select("*").order("train_number")
        if not include_inactive:
            q = q.eq("is_active", True)
        rows = q.execute().data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            sql = "SELECT * FROM trains " + ("" if include_inactive else "WHERE is_active = 1 ") + "ORDER BY train_number"
            rows = _rows_to_dicts(conn.execute(sql).fetchall())
    for t in rows:
        src = smap.get(int(t["source_station_id"]), {})
        dst = smap.get(int(t["destination_station_id"]), {})
        t["source_code"] = src.get("station_code", "")
        t["source_name"] = src.get("station_name", "")
        t["source_city"] = src.get("city", "")
        t["dest_code"] = dst.get("station_code", "")
        t["dest_name"] = dst.get("station_name", "")
        t["dest_city"] = dst.get("city", "")
        t["is_featured"] = _bool(t.get("is_featured"))
        t["is_active"] = _bool(t.get("is_active", True))
    return rows


def get_train_detail(train_id_or_number: str | int, journey_date: str | None = None) -> dict[str, Any] | None:
    key = str(train_id_or_number).strip()
    smap = _all_stations_map()
    if Config.use_supabase():
        sb = _get_supabase()
        if key.isdigit() and len(key) < 5:
            r = sb.table("trains").select("*").eq("train_id", int(key)).limit(1).execute()
        else:
            r = sb.table("trains").select("*").eq("train_number", key).limit(1).execute()
            if not r.data and key.isdigit():
                r = sb.table("trains").select("*").eq("train_id", int(key)).limit(1).execute()
        train = r.data[0] if r.data else None
    else:
        init_db()
        with _sqlite_conn() as conn:
            row = conn.execute("SELECT * FROM trains WHERE train_number = ?", (key,)).fetchone()
            if not row and key.isdigit():
                row = conn.execute("SELECT * FROM trains WHERE train_id = ?", (int(key),)).fetchone()
            train = dict(row) if row else None
    if not train:
        return None
    tid = int(train["train_id"])
    src = smap.get(int(train["source_station_id"]), {})
    dst = smap.get(int(train["destination_station_id"]), {})
    train["source_code"] = src.get("station_code", "")
    train["source_name"] = src.get("station_name", "")
    train["dest_code"] = dst.get("station_code", "")
    train["dest_name"] = dst.get("station_name", "")
    train["is_featured"] = _bool(train.get("is_featured"))
    train["is_active"] = _bool(train.get("is_active", True))
    train["stops"] = get_train_route_stops(tid)
    classes = get_train_classes(tid)
    jdate = journey_date or today_str()
    for c in classes:
        c["availability"] = ensure_availability(tid, train["train_number"], c, jdate)
    train["classes"] = classes
    train["journey_date"] = jdate
    return train


def create_train_admin(data: dict[str, Any]) -> dict[str, Any]:
    src = get_station_by_code(data["source_code"])
    dst = get_station_by_code(data["dest_code"])
    if not src or not dst:
        raise ValueError("Invalid source or destination station code.")
    payload = {
        "train_number": str(data["train_number"]).strip(),
        "train_name": data["train_name"].strip(),
        "train_type": data.get("train_type", "Superfast"),
        "source_station_id": int(src["station_id"]),
        "destination_station_id": int(dst["station_id"]),
        "departure_time": data["departure_time"],
        "arrival_time": data["arrival_time"],
        "duration_minutes": int(data["duration_minutes"]),
        "distance_km": int(data["distance_km"]),
        "running_days": data.get("running_days", "Mon,Tue,Wed,Thu,Fri,Sat,Sun"),
        "is_featured": bool(data.get("is_featured", False)),
        "is_active": bool(data.get("is_active", True)),
    }
    if Config.use_supabase():
        sb = _get_supabase()
        t = sb.table("trains").insert(payload).execute().data[0]
        tid = int(t["train_id"])
        stops = data.get("stops") or [
            {"station_code": src["station_code"], "arrival_time": None, "departure_time": payload["departure_time"], "halt_minutes": 0, "day_number": 1, "distance_from_source_km": 0, "platform_no": 1},
            {"station_code": dst["station_code"], "arrival_time": payload["arrival_time"], "departure_time": None, "halt_minutes": 0, "day_number": 1, "distance_from_source_km": payload["distance_km"], "platform_no": 1},
        ]
        for seq, st in enumerate(stops, start=1):
            station = get_station_by_code(st["station_code"])
            if station:
                sb.table("train_routes").insert({
                    "train_id": tid, "station_id": int(station["station_id"]),
                    "stop_sequence": seq, "arrival_time": st.get("arrival_time"),
                    "departure_time": st.get("departure_time"),
                    "halt_minutes": int(st.get("halt_minutes", 0)),
                    "day_number": int(st.get("day_number", 1)),
                    "distance_from_source_km": int(st.get("distance_from_source_km", 0)),
                    "platform_no": int(st.get("platform_no", 1)),
                }).execute()
        classes = data.get("classes") or [{"class_code": "3A", "num_coaches": 4, "base_fare": 1000}, {"class_code": "SL", "num_coaches": 6, "base_fare": 400}]
        for cl in classes:
            meta = CLASS_CATALOG.get(cl["class_code"], CLASS_CATALOG["SL"])
            sb.table("travel_classes").insert({
                "train_id": tid, "class_code": cl["class_code"], "class_name": meta["name"],
                "coach_prefix": meta["prefix"], "num_coaches": int(cl.get("num_coaches", 2)),
                "seats_per_coach": meta["seats_per_coach"], "base_fare": float(cl.get("base_fare", 500)),
                "fare_per_km": round(float(cl.get("base_fare", 500)) / max(1, payload["distance_km"]), 2),
                "reservation_charge": meta["res"], "superfast_charge": meta["sf"],
                "gst_percent": meta["gst"], "has_rac": meta["has_rac"],
            }).execute()
        return get_train_detail(tid) or t

    init_db()
    with _sqlite_conn() as conn:
        cur = conn.execute(
            """INSERT INTO trains
               (train_number, train_name, train_type, source_station_id, destination_station_id,
                departure_time, arrival_time, duration_minutes, distance_km, running_days, is_featured, is_active)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (payload["train_number"], payload["train_name"], payload["train_type"],
             payload["source_station_id"], payload["destination_station_id"],
             payload["departure_time"], payload["arrival_time"], payload["duration_minutes"],
             payload["distance_km"], payload["running_days"],
             1 if payload["is_featured"] else 0, 1 if payload["is_active"] else 0),
        )
        tid = int(cur.lastrowid)
        stops = data.get("stops") or [
            {"station_code": src["station_code"], "arrival_time": None, "departure_time": payload["departure_time"], "halt_minutes": 0, "day_number": 1, "distance_from_source_km": 0, "platform_no": 1},
            {"station_code": dst["station_code"], "arrival_time": payload["arrival_time"], "departure_time": None, "halt_minutes": 0, "day_number": 1, "distance_from_source_km": payload["distance_km"], "platform_no": 1},
        ]
        for seq, st in enumerate(stops, start=1):
            station = get_station_by_code(st["station_code"])
            if station:
                conn.execute(
                    """INSERT INTO train_routes (train_id, station_id, stop_sequence, arrival_time, departure_time, halt_minutes, day_number, distance_from_source_km, platform_no)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (tid, int(station["station_id"]), seq, st.get("arrival_time"), st.get("departure_time"),
                     int(st.get("halt_minutes", 0)), int(st.get("day_number", 1)),
                     int(st.get("distance_from_source_km", 0)), int(st.get("platform_no", 1))),
                )
        classes = data.get("classes") or [{"class_code": "3A", "num_coaches": 4, "base_fare": 1000}, {"class_code": "SL", "num_coaches": 6, "base_fare": 400}]
        for cl in classes:
            meta = CLASS_CATALOG.get(cl["class_code"], CLASS_CATALOG["SL"])
            conn.execute(
                """INSERT INTO travel_classes
                   (train_id, class_code, class_name, coach_prefix, num_coaches, seats_per_coach,
                    base_fare, fare_per_km, reservation_charge, superfast_charge, gst_percent, has_rac)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (tid, cl["class_code"], meta["name"], meta["prefix"], int(cl.get("num_coaches", 2)),
                 meta["seats_per_coach"], float(cl.get("base_fare", 500)),
                 round(float(cl.get("base_fare", 500)) / max(1, payload["distance_km"]), 2),
                 meta["res"], meta["sf"], meta["gst"], 1 if meta["has_rac"] else 0),
            )
    return get_train_detail(tid) or {}


def update_train_admin(train_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
    allowed = {"train_number", "train_name", "train_type", "departure_time", "arrival_time",
               "duration_minutes", "distance_km", "running_days", "is_featured", "is_active"}
    clean: dict[str, Any] = {}
    for k, v in data.items():
        if k in allowed:
            if k in ("duration_minutes", "distance_km"):
                clean[k] = int(v)
            elif k in ("is_featured", "is_active"):
                clean[k] = bool(v) if Config.use_supabase() else (1 if v else 0)
            else:
                clean[k] = v
    if Config.use_supabase():
        if clean:
            _get_supabase().table("trains").update(clean).eq("train_id", train_id).execute()
        if "stops" in data and isinstance(data["stops"], list):
            sb = _get_supabase()
            sb.table("train_routes").delete().eq("train_id", train_id).execute()
            for seq, st in enumerate(data["stops"], start=1):
                station = get_station_by_code(st["station_code"])
                if station:
                    sb.table("train_routes").insert({
                        "train_id": train_id, "station_id": int(station["station_id"]),
                        "stop_sequence": seq, "arrival_time": st.get("arrival_time"),
                        "departure_time": st.get("departure_time"),
                        "halt_minutes": int(st.get("halt_minutes", 0)),
                        "day_number": int(st.get("day_number", 1)),
                        "distance_from_source_km": int(st.get("distance_from_source_km", 0)),
                        "platform_no": int(st.get("platform_no", 1)),
                    }).execute()
    else:
        init_db()
        with _sqlite_conn() as conn:
            if clean:
                cols = ", ".join(f"{k} = ?" for k in clean)
                conn.execute(f"UPDATE trains SET {cols} WHERE train_id = ?", (*clean.values(), train_id))
            if "stops" in data and isinstance(data["stops"], list):
                conn.execute("DELETE FROM train_routes WHERE train_id = ?", (train_id,))
                for seq, st in enumerate(data["stops"], start=1):
                    station = get_station_by_code(st["station_code"])
                    if station:
                        conn.execute(
                            """INSERT INTO train_routes (train_id, station_id, stop_sequence, arrival_time, departure_time, halt_minutes, day_number, distance_from_source_km, platform_no)
                               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                            (train_id, int(station["station_id"]), seq, st.get("arrival_time"), st.get("departure_time"),
                             int(st.get("halt_minutes", 0)), int(st.get("day_number", 1)),
                             int(st.get("distance_from_source_km", 0)), int(st.get("platform_no", 1))),
                        )
    return get_train_detail(train_id)


def delete_train_admin(train_id: int) -> None:
    if Config.use_supabase():
        _get_supabase().table("trains").delete().eq("train_id", train_id).execute()
        return
    init_db()
    with _sqlite_conn() as conn:
        conn.execute("DELETE FROM trains WHERE train_id = ?", (train_id,))


def update_fare_and_availability(train_id: int, class_code: str, data: dict[str, Any]) -> dict[str, Any]:
    cc = class_code.upper()
    class_updates: dict[str, Any] = {}
    for k in ("base_fare", "reservation_charge", "superfast_charge", "gst_percent"):
        if k in data and data[k] not in (None, ""):
            class_updates[k] = float(data[k])
    if "num_coaches" in data and data["num_coaches"] not in (None, ""):
        class_updates["num_coaches"] = int(data["num_coaches"])

    jdate = data.get("journey_date") or today_str()
    avail_updates: dict[str, Any] = {}
    for k in ("available_seats", "rac_seats", "waitlist_count", "total_seats"):
        if k in data and data[k] not in (None, ""):
            avail_updates[k] = max(0, int(data[k]))

    if Config.use_supabase():
        sb = _get_supabase()
        if class_updates:
            sb.table("travel_classes").update(class_updates).eq("train_id", train_id).eq("class_code", cc).execute()
        if avail_updates:
            existing = sb.table("seat_availability").select("*").eq("train_id", train_id).eq("class_code", cc).eq("journey_date", jdate).limit(1).execute().data
            cl = sb.table("travel_classes").select("*").eq("train_id", train_id).eq("class_code", cc).limit(1).execute().data
            has_rac = _bool(cl[0]["has_rac"]) if cl else True
            merged = {**(existing[0] if existing else {"total_seats": 100, "available_seats": 50, "rac_seats": 12, "waitlist_count": 0}), **avail_updates}
            merged["status"] = compute_availability_status(int(merged["available_seats"]), int(merged["rac_seats"]), int(merged["waitlist_count"]), has_rac)
            merged["updated_at"] = now_iso()
            merged["train_id"] = train_id
            merged["class_code"] = cc
            merged["journey_date"] = jdate
            sb.table("seat_availability").upsert(merged, on_conflict="train_id,class_code,journey_date").execute()
    else:
        init_db()
        with _sqlite_conn() as conn:
            if class_updates:
                cols = ", ".join(f"{k} = ?" for k in class_updates)
                conn.execute(f"UPDATE travel_classes SET {cols} WHERE train_id = ? AND class_code = ?", (*class_updates.values(), train_id, cc))
            if avail_updates:
                row = conn.execute("SELECT * FROM seat_availability WHERE train_id = ? AND class_code = ? AND journey_date = ?", (train_id, cc, jdate)).fetchone()
                cl = conn.execute("SELECT has_rac FROM travel_classes WHERE train_id = ? AND class_code = ?", (train_id, cc)).fetchone()
                has_rac = _bool(cl["has_rac"]) if cl else True
                base = dict(row) if row else {"total_seats": 100, "available_seats": 50, "rac_seats": 12, "waitlist_count": 0}
                base.update(avail_updates)
                st = compute_availability_status(int(base["available_seats"]), int(base["rac_seats"]), int(base["waitlist_count"]), has_rac)
                conn.execute(
                    """INSERT INTO seat_availability (train_id, class_code, journey_date, total_seats, available_seats, rac_seats, waitlist_count, status, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                       ON CONFLICT(train_id, class_code, journey_date) DO UPDATE SET
                       total_seats=excluded.total_seats, available_seats=excluded.available_seats,
                       rac_seats=excluded.rac_seats, waitlist_count=excluded.waitlist_count,
                       status=excluded.status, updated_at=excluded.updated_at""",
                    (train_id, cc, jdate, int(base["total_seats"]), int(base["available_seats"]), int(base["rac_seats"]), int(base["waitlist_count"]), st, now_iso()),
                )
    return get_train_detail(train_id, jdate) or {}


# ---------------------------------------------------------------------------
# BOOKINGS, PASSENGERS, PAYMENTS & CANCELLATIONS
# ---------------------------------------------------------------------------
def _hydrate_booking(b: dict[str, Any]) -> dict[str, Any]:
    smap = _all_stations_map()
    tid = int(b["train_id"])
    bid = int(b["booking_id"])
    if Config.use_supabase():
        sb = _get_supabase()
        train = sb.table("trains").select("*").eq("train_id", tid).limit(1).execute().data
        train = train[0] if train else {}
        pax = sb.table("passengers").select("*").eq("booking_id", bid).order("passenger_id").execute().data or []
        pay = sb.table("payments").select("*").eq("booking_id", bid).order("created_at", desc=True).execute().data or []
        can = sb.table("cancellations").select("*").eq("booking_id", bid).limit(1).execute().data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            trow = conn.execute("SELECT * FROM trains WHERE train_id = ?", (tid,)).fetchone()
            train = dict(trow) if trow else {}
            pax = _rows_to_dicts(conn.execute("SELECT * FROM passengers WHERE booking_id = ? ORDER BY passenger_id ASC", (bid,)).fetchall())
            pay = _rows_to_dicts(conn.execute("SELECT * FROM payments WHERE booking_id = ? ORDER BY created_at DESC", (bid,)).fetchall())
            can = _rows_to_dicts(conn.execute("SELECT * FROM cancellations WHERE booking_id = ?", (bid,)).fetchall())

    fs = smap.get(int(b["from_station_id"]), {})
    ts = smap.get(int(b["to_station_id"]), {})
    out = dict(b)
    out["train_number"] = train.get("train_number", "")
    out["train_name"] = train.get("train_name", "")
    out["train_type"] = train.get("train_type", "")
    out["departure_time"] = train.get("departure_time", "")
    out["arrival_time"] = train.get("arrival_time", "")
    out["duration_minutes"] = train.get("duration_minutes", 0)
    out["from_code"] = fs.get("station_code", "")
    out["from_name"] = fs.get("station_name", "")
    out["from_city"] = fs.get("city", "")
    out["to_code"] = ts.get("station_code", "")
    out["to_name"] = ts.get("station_name", "")
    out["to_city"] = ts.get("city", "")
    out["is_demo"] = _bool(out.get("is_demo", True))
    for k in ("base_fare_total", "reservation_charge_total", "superfast_charge_total",
              "quota_charge_total", "tax_amount", "discount_amount", "total_amount"):
        out[k] = float(out.get(k) or 0)
    for p in pax:
        p["is_senior_citizen"] = _bool(p.get("is_senior_citizen"))
        p["fare_share"] = float(p.get("fare_share") or 0)
    out["passengers"] = pax
    out["payments"] = [{k: v for k, v in py.items() if k != "raw_response"} for py in pay]
    out["cancellation"] = can[0] if can else None
    return out


def create_booking_pending(booking_data: dict[str, Any], passengers: list[dict[str, Any]]) -> dict[str, Any]:
    booking_data = {**booking_data, "booking_ref": generate_booking_ref(), "pnr_number": generate_pnr()}
    if Config.use_supabase():
        sb = _get_supabase()
        b = sb.table("bookings").insert(booking_data).execute().data[0]
        bid = int(b["booking_id"])
        for p in passengers:
            sb.table("passengers").insert({**p, "booking_id": bid}).execute()
        return _hydrate_booking(b)

    init_db()
    with _sqlite_conn() as conn:
        cols = ", ".join(booking_data.keys())
        ph = ", ".join("?" for _ in booking_data)
        cur = conn.execute(f"INSERT INTO bookings ({cols}) VALUES ({ph})", tuple(booking_data.values()))
        bid = int(cur.lastrowid)
        for p in passengers:
            pdata = {**p, "booking_id": bid}
            pdata["is_senior_citizen"] = 1 if pdata.get("is_senior_citizen") else 0
            pcols = ", ".join(pdata.keys())
            pph = ", ".join("?" for _ in pdata)
            conn.execute(f"INSERT INTO passengers ({pcols}) VALUES ({pph})", tuple(pdata.values()))
        row = dict(conn.execute("SELECT * FROM bookings WHERE booking_id = ?", (bid,)).fetchone())
    return _hydrate_booking(row)


def get_booking_by_id(booking_id: int) -> dict[str, Any] | None:
    if Config.use_supabase():
        r = _get_supabase().table("bookings").select("*").eq("booking_id", booking_id).limit(1).execute()
        return _hydrate_booking(r.data[0]) if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM bookings WHERE booking_id = ?", (booking_id,)).fetchone()
        return _hydrate_booking(dict(row)) if row else None


def get_booking_by_pnr(pnr: str) -> dict[str, Any] | None:
    p = pnr.strip()
    if Config.use_supabase():
        r = _get_supabase().table("bookings").select("*").eq("pnr_number", p).limit(1).execute()
        return _hydrate_booking(r.data[0]) if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM bookings WHERE pnr_number = ?", (p,)).fetchone()
        return _hydrate_booking(dict(row)) if row else None


def list_user_bookings(user_id: int) -> list[dict[str, Any]]:
    if Config.use_supabase():
        r = _get_supabase().table("bookings").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
        rows = r.data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            rows = _rows_to_dicts(conn.execute("SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall())
    return [_hydrate_booking(r) for r in rows]


def list_all_bookings(pnr: str = "") -> list[dict[str, Any]]:
    if Config.use_supabase():
        q = _get_supabase().table("bookings").select("*").order("created_at", desc=True)
        if pnr:
            q = q.eq("pnr_number", pnr.strip())
        rows = q.execute().data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            if pnr:
                rows = _rows_to_dicts(conn.execute("SELECT * FROM bookings WHERE pnr_number LIKE ? ORDER BY created_at DESC", (f"%{pnr.strip()}%",)).fetchall())
            else:
                rows = _rows_to_dicts(conn.execute("SELECT * FROM bookings ORDER BY created_at DESC").fetchall())
    return [_hydrate_booking(r) for r in rows]


def create_payment_record(data: dict[str, Any]) -> dict[str, Any]:
    if Config.use_supabase():
        r = _get_supabase().table("payments").insert(data).execute()
        return r.data[0]
    init_db()
    with _sqlite_conn() as conn:
        cols = ", ".join(data.keys())
        ph = ", ".join("?" for _ in data)
        cur = conn.execute(f"INSERT INTO payments ({cols}) VALUES ({ph})", tuple(data.values()))
        return dict(conn.execute("SELECT * FROM payments WHERE payment_id = ?", (cur.lastrowid,)).fetchone())


def get_payment_by_order(order_id: str) -> dict[str, Any] | None:
    if Config.use_supabase():
        r = _get_supabase().table("payments").select("*").eq("order_id", order_id).limit(1).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM payments WHERE order_id = ?", (order_id,)).fetchone()
        return dict(row) if row else None


def get_payment_by_idempotency(key: str) -> dict[str, Any] | None:
    if Config.use_supabase():
        r = _get_supabase().table("payments").select("*").eq("idempotency_key", key).limit(1).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT * FROM payments WHERE idempotency_key = ?", (key,)).fetchone()
        return dict(row) if row else None


def mark_payment_failed(order_id: str, reason: str) -> None:
    if Config.use_supabase():
        sb = _get_supabase()
        pay = get_payment_by_order(order_id)
        sb.table("payments").update({"status": "FAILED", "failure_reason": reason, "updated_at": now_iso()}).eq("order_id", order_id).execute()
        if pay:
            sb.table("bookings").update({"payment_status": "FAILED", "booking_status": "FAILED", "updated_at": now_iso()}).eq("booking_id", pay["booking_id"]).execute()
        return
    init_db()
    with _sqlite_conn() as conn:
        row = conn.execute("SELECT booking_id FROM payments WHERE order_id = ?", (order_id,)).fetchone()
        conn.execute("UPDATE payments SET status = 'FAILED', failure_reason = ?, updated_at = ? WHERE order_id = ?", (reason, now_iso(), order_id))
        if row:
            conn.execute("UPDATE bookings SET payment_status = 'FAILED', booking_status = 'FAILED', updated_at = ? WHERE booking_id = ?", (now_iso(), row["booking_id"]))


def confirm_booking_payment_atomic(
    booking_id: int,
    order_id: str,
    gateway_payment_id: str,
    gateway_signature: str,
    payment_method: str,
    raw_response: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Atomic payment confirmation + seat deduction + berth assignment."""
    if Config.use_supabase():
        res = _get_supabase().rpc(
            "confirm_booking_payment",
            {
                "p_booking_id": booking_id,
                "p_order_id": order_id,
                "p_gateway_payment_id": gateway_payment_id,
                "p_gateway_signature": gateway_signature,
                "p_payment_method": payment_method,
                "p_raw_response": raw_response or {},
            },
        ).execute()
        return res.data or {}

    init_db()
    conn = _sqlite_conn()
    try:
        conn.execute("BEGIN IMMEDIATE")
        b = conn.execute("SELECT * FROM bookings WHERE booking_id = ?", (booking_id,)).fetchone()
        if not b:
            raise ValueError("Booking not found")
        if b["payment_status"] == "PAID" and b["booking_status"] in ("CONFIRMED", "RAC", "WAITLISTED"):
            conn.commit()
            return {"already_processed": True, "booking_id": booking_id, "pnr_number": b["pnr_number"], "booking_status": b["booking_status"]}

        pay = conn.execute("SELECT * FROM payments WHERE order_id = ? AND booking_id = ?", (order_id, booking_id)).fetchone()
        if not pay:
            raise ValueError("Payment order not found")

        cl = conn.execute("SELECT * FROM travel_classes WHERE train_id = ? AND class_code = ?", (b["train_id"], b["class_code"])).fetchone()
        train = conn.execute("SELECT train_number FROM trains WHERE train_id = ?", (b["train_id"],)).fetchone()
        seats_per_coach = int(cl["seats_per_coach"]) if cl else 64
        prefix = cl["coach_prefix"] if cl else "B"
        has_rac = _bool(cl["has_rac"]) if cl else True
        total_seats = int(cl["num_coaches"]) * seats_per_coach if cl else 128

        av = conn.execute(
            "SELECT * FROM seat_availability WHERE train_id = ? AND class_code = ? AND journey_date = ?",
            (b["train_id"], b["class_code"], b["journey_date"]),
        ).fetchone()
        if not av:
            seed = _seeded_availability(train["train_number"], b["class_code"], b["journey_date"], total_seats, has_rac)
            conn.execute(
                """INSERT INTO seat_availability (train_id, class_code, journey_date, total_seats, available_seats, rac_seats, waitlist_count, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (b["train_id"], b["class_code"], b["journey_date"], seed["total_seats"], seed["available_seats"], seed["rac_seats"], seed["waitlist_count"], seed["status"]),
            )
            av = conn.execute(
                "SELECT * FROM seat_availability WHERE train_id = ? AND class_code = ? AND journey_date = ?",
                (b["train_id"], b["class_code"], b["journey_date"]),
            ).fetchone()

        new_avail = int(av["available_seats"])
        new_rac = int(av["rac_seats"])
        new_wl = int(av["waitlist_count"])
        bstatus = "CONFIRMED"

        pax_rows = conn.execute("SELECT * FROM passengers WHERE booking_id = ? ORDER BY passenger_id ASC", (booking_id,)).fetchall()
        berth_cycle = ["Lower Berth", "Middle Berth", "Upper Berth", "Side Lower", "Side Upper"]
        for idx, p in enumerate(pax_rows):
            if new_avail > 0:
                new_avail -= 1
                seat_no = max(1, int(av["total_seats"]) - new_avail)
                coach = f"{prefix}{1 + ((seat_no - 1) // max(1, seats_per_coach))}"
                berth = str(1 + ((seat_no - 1) % max(1, seats_per_coach)))
                btype = p["berth_preference"] if p["berth_preference"] != "No Preference" else berth_cycle[idx % len(berth_cycle)]
                pstatus = f"CNF/{coach}/{berth}"
            elif has_rac and new_rac > 0:
                new_rac -= 1
                coach = f"{prefix}1"
                berth = f"RAC-{12 - new_rac}"
                btype = "Side Lower"
                pstatus = f"RAC/{12 - new_rac}"
                bstatus = "RAC"
            else:
                new_wl += 1
                coach = "WL"
                berth = f"WL-{new_wl}"
                btype = "Waitlist"
                pstatus = f"GNWL/{new_wl}"
                bstatus = "WAITLISTED"
            conn.execute(
                "UPDATE passengers SET assigned_coach = ?, assigned_berth = ?, berth_type = ?, current_status = ? WHERE passenger_id = ?",
                (coach, berth, btype, pstatus, p["passenger_id"]),
            )

        new_st = compute_availability_status(new_avail, new_rac, new_wl, has_rac)
        conn.execute(
            "UPDATE seat_availability SET available_seats = ?, rac_seats = ?, waitlist_count = ?, status = ?, updated_at = ? WHERE availability_id = ?",
            (new_avail, new_rac, new_wl, new_st, now_iso(), av["availability_id"]),
        )
        conn.execute(
            "UPDATE payments SET gateway_payment_id = ?, gateway_signature = ?, payment_method = ?, status = 'PAID', raw_response = ?, updated_at = ? WHERE payment_id = ?",
            (gateway_payment_id, gateway_signature, payment_method, json.dumps(raw_response or {}), now_iso(), pay["payment_id"]),
        )
        conn.execute(
            "UPDATE bookings SET booking_status = ?, payment_status = 'PAID', updated_at = ? WHERE booking_id = ?",
            (bstatus, now_iso(), booking_id),
        )
        conn.commit()
        return {"already_processed": False, "booking_id": booking_id, "pnr_number": b["pnr_number"], "booking_status": bstatus, "remaining_seats": new_avail}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def cancel_booking_atomic(
    booking_id: int, user_id: int, reason: str, cancellation_charge: float, refund_amount: float
) -> dict[str, Any]:
    if Config.use_supabase():
        res = _get_supabase().rpc(
            "cancel_booking_atomic",
            {
                "p_booking_id": booking_id,
                "p_user_id": user_id,
                "p_reason": reason,
                "p_cancellation_charge": cancellation_charge,
                "p_refund_amount": refund_amount,
            },
        ).execute()
        return res.data or {}

    init_db()
    conn = _sqlite_conn()
    try:
        conn.execute("BEGIN IMMEDIATE")
        b = conn.execute("SELECT * FROM bookings WHERE booking_id = ?", (booking_id,)).fetchone()
        if not b:
            raise ValueError("Booking not found")
        if b["booking_status"] == "CANCELLED":
            raise ValueError("Booking is already cancelled")

        cnf_cnt = conn.execute(
            "SELECT COUNT(*) FROM passengers WHERE booking_id = ? AND current_status LIKE 'CNF/%'",
            (booking_id,),
        ).fetchone()[0]

        conn.execute(
            "UPDATE bookings SET booking_status = 'CANCELLED', payment_status = CASE WHEN payment_status = 'PAID' THEN 'REFUNDED' ELSE payment_status END, updated_at = ? WHERE booking_id = ?",
            (now_iso(), booking_id),
        )
        conn.execute("UPDATE passengers SET current_status = 'CAN' WHERE booking_id = ?", (booking_id,))
        conn.execute("UPDATE payments SET status = CASE WHEN status = 'PAID' THEN 'REFUNDED' ELSE status END, updated_at = ? WHERE booking_id = ?", (now_iso(), booking_id))

        if cnf_cnt > 0:
            cl = conn.execute("SELECT has_rac FROM travel_classes WHERE train_id = ? AND class_code = ?", (b["train_id"], b["class_code"])).fetchone()
            av = conn.execute(
                "SELECT * FROM seat_availability WHERE train_id = ? AND class_code = ? AND journey_date = ?",
                (b["train_id"], b["class_code"], b["journey_date"]),
            ).fetchone()
            if av:
                restored = min(int(av["total_seats"]), int(av["available_seats"]) + int(cnf_cnt))
                st = compute_availability_status(restored, int(av["rac_seats"]), int(av["waitlist_count"]), _bool(cl["has_rac"]) if cl else True)
                conn.execute(
                    "UPDATE seat_availability SET available_seats = ?, status = ?, updated_at = ? WHERE availability_id = ?",
                    (restored, st, now_iso(), av["availability_id"]),
                )

        conn.execute(
            """INSERT OR IGNORE INTO cancellations (booking_id, user_id, reason, cancellation_charge, refund_amount, status, processed_at)
               VALUES (?, ?, ?, ?, ?, 'PROCESSED', ?)""",
            (booking_id, user_id, reason, cancellation_charge, refund_amount, now_iso()),
        )
        conn.commit()
        return {"booking_id": booking_id, "status": "CANCELLED", "restored_seats": cnf_cnt, "refund_amount": refund_amount, "cancellation_charge": cancellation_charge}
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def list_cancellations() -> list[dict[str, Any]]:
    if Config.use_supabase():
        rows = _get_supabase().table("cancellations").select("*").order("cancelled_at", desc=True).execute().data or []
    else:
        init_db()
        with _sqlite_conn() as conn:
            rows = _rows_to_dicts(conn.execute("SELECT * FROM cancellations ORDER BY cancelled_at DESC").fetchall())
    for c in rows:
        b = get_booking_by_id(int(c["booking_id"]))
        if b:
            c["pnr_number"] = b["pnr_number"]
            c["train_number"] = b["train_number"]
            c["train_name"] = b["train_name"]
            c["journey_date"] = b["journey_date"]
    return rows


def update_cancellation_status(cancellation_id: int, status: str, remarks: str) -> dict[str, Any] | None:
    payload = {"status": status, "admin_remarks": remarks, "processed_at": now_iso()}
    if Config.use_supabase():
        r = _get_supabase().table("cancellations").update(payload).eq("cancellation_id", cancellation_id).execute()
        return r.data[0] if r.data else None
    init_db()
    with _sqlite_conn() as conn:
        conn.execute("UPDATE cancellations SET status = ?, admin_remarks = ?, processed_at = ? WHERE cancellation_id = ?", (status, remarks, now_iso(), cancellation_id))
        row = conn.execute("SELECT * FROM cancellations WHERE cancellation_id = ?", (cancellation_id,)).fetchone()
        return dict(row) if row else None


# ---------------------------------------------------------------------------
# SEARCH HISTORY & SUPPORT TICKETS
# ---------------------------------------------------------------------------
def record_search_history(user_id: int, payload: dict[str, Any]) -> None:
    data = {
        "user_id": user_id,
        "from_code": payload["from_code"].upper(),
        "to_code": payload["to_code"].upper(),
        "journey_date": payload["journey_date"],
        "class_code": payload.get("class_code") or "ALL",
        "quota": payload.get("quota") or "General",
        "passengers": int(payload.get("passengers") or 1),
    }
    if Config.use_supabase():
        _get_supabase().table("search_history").insert(data).execute()
        return
    init_db()
    with _sqlite_conn() as conn:
        conn.execute(
            """INSERT INTO search_history (user_id, from_code, to_code, journey_date, class_code, quota, passengers)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (data["user_id"], data["from_code"], data["to_code"], data["journey_date"], data["class_code"], data["quota"], data["passengers"]),
        )


def list_search_history(user_id: int, limit: int = 8) -> list[dict[str, Any]]:
    if Config.use_supabase():
        r = _get_supabase().table("search_history").select("*").eq("user_id", user_id).order("created_at", desc=True).limit(limit).execute()
        return r.data or []
    init_db()
    with _sqlite_conn() as conn:
        return _rows_to_dicts(conn.execute("SELECT * FROM search_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?", (user_id, limit)).fetchall())


def create_support_ticket(data: dict[str, Any]) -> dict[str, Any]:
    payload = {
        "name": data["name"].strip(),
        "email": data["email"].strip(),
        "mobile": (data.get("mobile") or "").strip(),
        "subject": data["subject"].strip(),
        "message": data["message"].strip(),
        "status": "OPEN",
    }
    if Config.use_supabase():
        return _get_supabase().table("support_tickets").insert(payload).execute().data[0]
    init_db()
    with _sqlite_conn() as conn:
        cur = conn.execute(
            "INSERT INTO support_tickets (name, email, mobile, subject, message, status) VALUES (?, ?, ?, ?, ?, 'OPEN')",
            (payload["name"], payload["email"], payload["mobile"], payload["subject"], payload["message"]),
        )
        return dict(conn.execute("SELECT * FROM support_tickets WHERE ticket_id = ?", (cur.lastrowid,)).fetchone())
