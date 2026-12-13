"""
EduCareer AI - Python ML Microservice (Flask)
"""

import os
from flask import Flask, jsonify, request
from model import predictor

app = Flask(__name__)


@app.get("/health")
def health():
    return jsonify({"status": "ok", "service": "educareer-ml-service"})


@app.post("/predict")
def predict():
    data = request.get_json(silent=True) or {}
    try:
        attendance_pct = float(data.get("attendance_pct", 75))
        internal_avg = float(data.get("internal_avg", 65))
        assignment_avg = float(data.get("assignment_avg", 70))
        prev_cgpa = float(data.get("prev_cgpa", 7.0))
        weak_subject_count = int(data.get("weak_subject_count", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid numeric input fields"}), 400

    result = predictor.predict(
        attendance_pct=attendance_pct,
        internal_avg=internal_avg,
        assignment_avg=assignment_avg,
        prev_cgpa=prev_cgpa,
        weak_subject_count=weak_subject_count,
    )
    return jsonify(result)


if __name__ == "__main__":
    port = int(os.environ.get("ML_PORT", 8001))
    app.run(host="127.0.0.1", port=port)
