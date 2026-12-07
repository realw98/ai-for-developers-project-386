from flask import Blueprint, jsonify

from app.generated.models import HealthResponse

health_bp = Blueprint("health", __name__)


@health_bp.get("/health")
def health():
    response = HealthResponse(status="ok")
    return jsonify(response.model_dump(mode="json")), 200
