from flask import Flask

from app.api.routes.health import health_bp


def register_routes(app: Flask):
    app.register_blueprint(health_bp, url_prefix="/api")