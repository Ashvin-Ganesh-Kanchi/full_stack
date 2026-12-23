"""RailConnect India — Main Flask application & React SPA server."""

from __future__ import annotations

from pathlib import Path

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from backend import db
from backend.routes.admin_routes import admin_bp
from backend.routes.auth_routes import auth_bp
from backend.routes.booking_routes import booking_bp
from backend.routes.payment_routes import payment_bp
from backend.routes.support_routes import support_bp
from backend.routes.train_routes import train_bp
from config import Config

BASE_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = BASE_DIR / "public"


def create_app() -> Flask:
    app = Flask(__name__, static_folder=str(PUBLIC_DIR), static_url_path="")
    app.config["SECRET_KEY"] = Config.SECRET_KEY

    origins = [o.strip() for o in Config.CORS_ORIGINS.split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins or "*"}})

    # Initialize local preview database automatically if Supabase env vars aren't configured
    db.init_db()

    # Register REST API Blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(train_bp)
    app.register_blueprint(booking_bp)
    app.register_blueprint(payment_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(support_bp)

    @app.errorhandler(404)
    def handle_404(exc):
        from flask import request
        if request.path.startswith("/api/"):
            return jsonify({"error": "API endpoint not found."}), 404
        return send_from_directory(PUBLIC_DIR, "index.html")

    @app.errorhandler(500)
    def handle_500(exc):
        return jsonify({"error": "Internal server error. Check backend logs for details."}), 500

    # Serve React SPA for all non-API routes
    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_spa(path: str):
        target = PUBLIC_DIR / path
        if path and target.exists() and target.is_file():
            return send_from_directory(PUBLIC_DIR, path)
        return send_from_directory(PUBLIC_DIR, "index.html")

    return app


app = create_app()

if __name__ == "__main__":
    status = db.get_db_status()
    print("=" * 64)
    print(f"RailConnect India running at http://localhost:{Config.PORT}")
    print(f"Database : {status['label']}")
    print("Demo Login (Admin): admin@railconnect.demo / Admin@123")
    print("Demo Login (User) : priya@railconnect.demo / User@123")
    print("=" * 64)
    app.run(host="0.0.0.0", port=Config.PORT, debug=Config.DEBUG)
