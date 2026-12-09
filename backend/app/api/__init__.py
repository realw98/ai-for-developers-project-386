from flask import Flask

from app.api.routes.availability import availability_bp
from app.api.routes.booking_window import booking_window_bp
from app.api.routes.bookings import bookings_bp
from app.api.routes.health import health_bp
from app.api.routes.meeting_types import meeting_types_bp


def register_routes(app: Flask):
    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(meeting_types_bp, url_prefix="/api")
    app.register_blueprint(booking_window_bp, url_prefix="/api")
    app.register_blueprint(availability_bp, url_prefix="/api")
    app.register_blueprint(bookings_bp, url_prefix="/api")

