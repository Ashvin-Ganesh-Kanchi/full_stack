"""Station search, train search/filter/sort, schedule details, availability & fare APIs."""

from __future__ import annotations

from datetime import date, datetime

from flask import Blueprint, g, jsonify, request

from backend import db
from backend.auth import optional_auth
from backend.seed_data import CLASS_CATALOG, POPULAR_DESTINATIONS, POPULAR_ROUTES
from backend.services.fare import calculate_fare, format_availability_label

train_bp = Blueprint("trains", __name__, url_prefix="/api")

WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _time_to_min(hhmm: str | None) -> int:
    if not hhmm or ":" not in hhmm:
        return 0
    h, m = hhmm.split(":")[:2]
    return int(h) * 60 + int(m)


def _duration_between(dep: str, arr: str, day_diff: int) -> int:
    d_min = _time_to_min(dep)
    a_min = _time_to_min(arr)
    total = (day_diff * 1440) + (a_min - d_min)
    return max(30, total)


def _runs_on_date(running_days: str, journey_date: str) -> bool:
    try:
        dt = datetime.strptime(journey_date, "%Y-%m-%d")
    except ValueError:
        return True
    day_abbr = WEEKDAYS[dt.weekday()]
    return day_abbr.lower() in running_days.lower()


@train_bp.get("/stations")
def stations():
    q = request.args.get("q", "")
    return jsonify({"stations": db.list_stations(q)}), 200


@train_bp.get("/popular-routes")
def popular_routes():
    return jsonify({
        "routes": POPULAR_ROUTES,
        "destinations": POPULAR_DESTINATIONS,
        "classes": [{"code": k, "name": v["name"]} for k, v in CLASS_CATALOG.items()],
    }), 200


@train_bp.get("/trains/featured")
def featured_trains():
    all_trains = db.list_trains()
    featured = [t for t in all_trains if t.get("is_featured")]
    jdate = request.args.get("date") or date.today().isoformat()
    result = []
    for t in featured[:8]:
        classes = db.get_train_classes(int(t["train_id"]))
        min_fare = min((float(c["base_fare"]) for c in classes), default=0)
        result.append({
            **t,
            "class_codes": [c["class_code"] for c in classes],
            "min_fare": min_fare,
            "journey_date": jdate,
        })
    return jsonify({"trains": result, "is_demo": True}), 200


@train_bp.get("/trains/search")
@optional_auth
def search_trains():
    from_code = request.args.get("from", "").strip().upper()
    to_code = request.args.get("to", "").strip().upper()
    jdate = request.args.get("date", "").strip() or date.today().isoformat()
    travel_class = request.args.get("class", "").strip().upper()
    quota = request.args.get("quota", "General").strip()
    passengers = max(1, min(6, int(request.args.get("passengers", 1) or 1)))
    sort_by = request.args.get("sort", "earliest").strip().lower()
    train_type = request.args.get("type", "").strip().lower()
    only_available = request.args.get("available_only", "false").lower() == "true"

    if not from_code or not to_code:
        return jsonify({"error": "Both origin (from) and destination (to) stations are required."}), 400
    if from_code == to_code:
        return jsonify({"error": "Origin and destination stations must be different."}), 400

    try:
        parsed_date = datetime.strptime(jdate, "%Y-%m-%d").date()
        if parsed_date < date.today():
            return jsonify({"error": "Journey date cannot be in the past."}), 400
    except ValueError:
        return jsonify({"error": "Invalid date format. Use YYYY-MM-DD."}), 400

    # Save search history for logged-in users
    if g.current_user_id:
        try:
            db.record_search_history(g.current_user_id, {
                "from_code": from_code, "to_code": to_code, "journey_date": jdate,
                "class_code": travel_class or "ALL", "quota": quota, "passengers": passengers,
            })
        except Exception:
            pass

    all_trains = db.list_trains()
    matches = []

    for t in all_trains:
        tid = int(t["train_id"])
        stops = db.get_train_route_stops(tid)
        from_stop = next((s for s in stops if s["station_code"].upper() == from_code), None)
        to_stop = next((s for s in stops if s["station_code"].upper() == to_code), None)
        if not from_stop or not to_stop:
            continue
        if int(from_stop["stop_sequence"]) >= int(to_stop["stop_sequence"]):
            continue

        # Build segment info
        seg_stops = [
            s for s in stops
            if int(from_stop["stop_sequence"]) <= int(s["stop_sequence"]) <= int(to_stop["stop_sequence"])
        ]
        seg_dist = max(1, int(to_stop["distance_from_source_km"]) - int(from_stop["distance_from_source_km"]))
        dist_ratio = min(1.0, seg_dist / max(1, int(t["distance_km"])))
        dep_time = from_stop["departure_time"] or t["departure_time"]
        arr_time = to_stop["arrival_time"] or t["arrival_time"]
        day_diff = int(to_stop["day_number"]) - int(from_stop["day_number"])
        seg_duration = (
            int(t["duration_minutes"])
            if (from_stop["stop_sequence"] == 1 and to_stop["stop_sequence"] == stops[-1]["stop_sequence"])
            else _duration_between(dep_time, arr_time, day_diff)
        )

        classes_raw = db.get_train_classes(tid)
        classes_out = []
        for c in classes_raw:
            av = db.ensure_availability(tid, t["train_number"], c, jdate)
            fare_info = calculate_fare(c, num_passengers=passengers, quota=quota, distance_ratio=dist_ratio)
            classes_out.append({
                "class_code": c["class_code"],
                "class_name": c["class_name"],
                "coach_prefix": c["coach_prefix"],
                "num_coaches": c["num_coaches"],
                "seats_per_coach": c["seats_per_coach"],
                "has_rac": c["has_rac"],
                "unit_fare": fare_info["base_fare_unit"],
                "fare_breakdown": fare_info,
                "availability": {
                    **av,
                    "label": format_availability_label(av, c["has_rac"]),
                },
            })

        if travel_class and travel_class != "ALL":
            if not any(c["class_code"] == travel_class for c in classes_out):
                continue
        if train_type and train_type not in t["train_type"].lower():
            continue
        if only_available and not any(c["availability"]["available_seats"] > 0 for c in classes_out):
            continue

        min_fare = min((c["fare_breakdown"]["per_passenger_fare"] for c in classes_out), default=0)
        max_avail = max((int(c["availability"]["available_seats"]) for c in classes_out), default=0)

        matches.append({
            "train_id": tid,
            "train_number": t["train_number"],
            "train_name": t["train_name"],
            "train_type": t["train_type"],
            "running_days": t["running_days"],
            "runs_on_date": _runs_on_date(t["running_days"], jdate),
            "from_code": from_stop["station_code"],
            "from_name": from_stop["station_name"],
            "to_code": to_stop["station_code"],
            "to_name": to_stop["station_name"],
            "departure_time": dep_time,
            "arrival_time": arr_time,
            "day_diff": day_diff,
            "duration_minutes": seg_duration,
            "distance_km": seg_dist,
            "intermediate_stops": seg_stops,
            "classes": classes_out,
            "min_fare": min_fare,
            "max_available": max_avail,
            "journey_date": jdate,
            "quota": quota,
            "is_demo": True,
        })

    if sort_by == "cheapest":
        matches.sort(key=lambda x: x["min_fare"])
    elif sort_by == "shortest":
        matches.sort(key=lambda x: x["duration_minutes"])
    elif sort_by == "availability":
        matches.sort(key=lambda x: x["max_available"], reverse=True)
    else:
        matches.sort(key=lambda x: _time_to_min(x["departure_time"]))

    return jsonify({
        "trains": matches,
        "count": len(matches),
        "query": {
            "from": from_code, "to": to_code, "date": jdate,
            "class": travel_class or "ALL", "quota": quota, "passengers": passengers,
        },
        "is_demo": True,
        "disclaimer": "Demonstration dataset: schedules, fares, and seat availability are simulated and not official Indian Railways data.",
    }), 200


@train_bp.get("/trains/list")
def list_all_trains():
    q = request.args.get("q", "").strip().lower()
    trains = db.list_trains()
    if q:
        trains = [
            t for t in trains
            if q in t["train_number"].lower()
            or q in t["train_name"].lower()
            or q in t["source_code"].lower()
            or q in t["dest_code"].lower()
            or q in t["source_city"].lower()
            or q in t["dest_city"].lower()
        ]
    return jsonify({"trains": trains, "is_demo": True}), 200


@train_bp.get("/trains/<train_ref>")
def train_detail(train_ref: str):
    jdate = request.args.get("date") or date.today().isoformat()
    detail = db.get_train_detail(train_ref, jdate)
    if not detail:
        return jsonify({"error": "Train not found."}), 404
    for c in detail["classes"]:
        c["availability"]["label"] = format_availability_label(c["availability"], c["has_rac"])
        c["fare_breakdown"] = calculate_fare(c, num_passengers=1, quota="General")
    return jsonify({"train": detail, "is_demo": True}), 200


@train_bp.get("/trains/<train_ref>/availability")
def train_availability(train_ref: str):
    jdate = request.args.get("date") or date.today().isoformat()
    class_code = request.args.get("class", "").strip().upper()
    detail = db.get_train_detail(train_ref, jdate)
    if not detail:
        return jsonify({"error": "Train not found."}), 404
    classes = detail["classes"]
    if class_code:
        classes = [c for c in classes if c["class_code"] == class_code]
    for c in classes:
        c["availability"]["label"] = format_availability_label(c["availability"], c["has_rac"])
    return jsonify({
        "train_number": detail["train_number"],
        "train_name": detail["train_name"],
        "journey_date": jdate,
        "classes": classes,
        "is_demo": True,
    }), 200


@train_bp.post("/fare/calculate")
def fare_calculate():
    data = request.get_json(silent=True) or {}
    train_ref = str(data.get("train_id") or data.get("train_number") or "")
    class_code = str(data.get("class_code", "")).upper()
    quota = str(data.get("quota", "General"))
    from_code = str(data.get("from_code", "")).upper()
    to_code = str(data.get("to_code", "")).upper()
    passengers = data.get("passengers") or []
    num_pax = int(data.get("num_passengers", len(passengers) or 1))

    detail = db.get_train_detail(train_ref)
    if not detail:
        return jsonify({"error": "Train not found."}), 404
    cls = next((c for c in detail["classes"] if c["class_code"] == class_code), None)
    if not cls:
        return jsonify({"error": f"Class {class_code} not available on this train."}), 400

    dist_ratio = 1.0
    if from_code and to_code:
        fs = next((s for s in detail["stops"] if s["station_code"].upper() == from_code), None)
        ts = next((s for s in detail["stops"] if s["station_code"].upper() == to_code), None)
        if fs and ts and int(ts["distance_from_source_km"]) > int(fs["distance_from_source_km"]):
            seg = int(ts["distance_from_source_km"]) - int(fs["distance_from_source_km"])
            dist_ratio = min(1.0, seg / max(1, int(detail["distance_km"])))

    fare = calculate_fare(cls, passengers=passengers, num_passengers=num_pax, quota=quota, distance_ratio=dist_ratio)
    return jsonify({"fare": fare}), 200
