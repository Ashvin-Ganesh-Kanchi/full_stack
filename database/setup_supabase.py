"""Push schema, RPC functions, and seed data to Supabase PostgreSQL."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv
import psycopg

BASE_DIR = Path(__file__).resolve().parent.parent
SQL_FILES = [
    BASE_DIR / "database" / "supabase_schema.sql",
    BASE_DIR / "database" / "supabase_rpc.sql",
    BASE_DIR / "database" / "supabase_seed.sql",
]


def main() -> None:
    load_dotenv(BASE_DIR / ".env")
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError("DATABASE_URL is not set in .env")

    print("Connecting to Supabase PostgreSQL...", flush=True)
    with psycopg.connect(
        database_url,
        autocommit=True,
        connect_timeout=10,
        sslmode="require",
    ) as conn:
        print("Connected!", flush=True)
        with conn.cursor() as cur:
            for sql_path in SQL_FILES:
                print(f"Running {sql_path.name}...", flush=True)
                sql = sql_path.read_text(encoding="utf-8")
                cur.execute(sql)
                print(f"  -> {sql_path.name} completed.", flush=True)

            cur.execute(
                """
                SELECT
                    (SELECT COUNT(*) FROM stations) AS stations,
                    (SELECT COUNT(*) FROM trains) AS trains,
                    (SELECT COUNT(*) FROM users) AS users,
                    (SELECT COUNT(*) FROM bookings) AS bookings
                """
            )
            stations, trains, users, bookings = cur.fetchone()
            print(
                f"Verification: stations={stations}, trains={trains}, "
                f"users={users}, bookings={bookings}"
            )


if __name__ == "__main__":
    main()
