"""Centralized configuration loaded from environment / .env file."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    PORT: int = int(os.environ.get("PORT", "8080"))
    DEBUG: bool = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    SECRET_KEY: str = os.environ.get("SECRET_KEY", "railconnect-dev-secret-change-me")
    JWT_SECRET: str = os.environ.get("JWT_SECRET", "railconnect-jwt-secret-change-me")
    JWT_EXPIRES_HOURS: int = int(os.environ.get("JWT_EXPIRES_HOURS", "24"))

    DB_MODE: str = os.environ.get("DB_MODE", "auto").strip().lower()
    SUPABASE_URL: str = os.environ.get("SUPABASE_URL", "").strip()
    SUPABASE_KEY: str = os.environ.get("SUPABASE_KEY", "").strip()
    SQLITE_PATH: str = os.environ.get(
        "SQLITE_PATH", str(BASE_DIR / "data" / "railconnect_demo.db")
    )

    RAZORPAY_KEY_ID: str = os.environ.get("RAZORPAY_KEY_ID", "").strip()
    RAZORPAY_KEY_SECRET: str = os.environ.get("RAZORPAY_KEY_SECRET", "").strip()

    SMTP_HOST: str = os.environ.get("SMTP_HOST", "").strip()
    SMTP_PORT: int = int(os.environ.get("SMTP_PORT", "587"))
    SMTP_USER: str = os.environ.get("SMTP_USER", "").strip()
    SMTP_PASSWORD: str = os.environ.get("SMTP_PASSWORD", "").strip()
    SMTP_FROM: str = os.environ.get(
        "SMTP_FROM", "RailConnect India <noreply@railconnect.demo>"
    )

    GOOGLE_MAPS_API_KEY: str = os.environ.get("GOOGLE_MAPS_API_KEY", "").strip()
    CORS_ORIGINS: str = os.environ.get("CORS_ORIGINS", "*")

    @classmethod
    def use_supabase(cls) -> bool:
        if cls.DB_MODE == "sqlite":
            return False
        if cls.DB_MODE == "supabase":
            return True
        return bool(cls.SUPABASE_URL and cls.SUPABASE_KEY)

    @classmethod
    def use_razorpay(cls) -> bool:
        return bool(cls.RAZORPAY_KEY_ID and cls.RAZORPAY_KEY_SECRET)
