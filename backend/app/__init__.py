from pathlib import Path

from flask import Flask, jsonify, send_from_directory

from app.api import register_routes
from app.config import Config
from app.extensions import init_extensions


def create_app(test_config=None):
    project_root = Path(__file__).resolve().parents[2]
    frontend_dist = project_root / "frontend" / "dist"

    app = Flask(
        __name__,
        static_folder=str(frontend_dist / "assets"),
        static_url_path="/assets",
    )

    app.config.from_object(Config)

    if test_config:
        app.config.update(test_config)

    Path(app.instance_path).mkdir(parents=True, exist_ok=True)

    init_extensions(app)
    register_routes(app)

    @app.get("/")
    def index():
        return send_from_directory(frontend_dist, "index.html")

    @app.get("/<path:path>")
    def spa_fallback(path: str):
        if path == "api" or path.startswith("api/"):
            return jsonify({"error": "Not found"}), 404

        return send_from_directory(frontend_dist, "index.html")

    return app