from flask import Blueprint, jsonify

#from app.generated.api_models import HealthResponse

health_bp = Blueprint("health", __name__)

@health_bp.get("/health")
def health():
    return jsonify({"status": "ok"}), 200
