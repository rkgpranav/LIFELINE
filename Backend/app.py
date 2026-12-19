
from flask import Flask, jsonify, request
from flask_cors import CORS

from simulator import (
    simulate_failure,
    find_critical_facilities,
    create_infrastructure
)

app = Flask(__name__)
CORS(app)


@app.route("/")
def home():
    return jsonify({
        "project": "LIFELINE",
        "message": "Infrastructure Intelligence System",
        "status": "Backend Running"
    })


@app.route("/api/facilities")
def facilities():
    graph = create_infrastructure()

    result = []

    for name, data in graph.nodes(data=True):
        result.append({
            "name": name,
            "category": data["category"],
            "status": data["status"]
        })

    return jsonify(result)


@app.route("/api/simulate", methods=["POST"])
def simulate():

    data = request.get_json(silent=True) or {}
    failed_facility = data.get("facility")

    if not failed_facility:
        return jsonify({
            "error": "Facility name is required"
        }), 400

    result = simulate_failure(failed_facility)

    if "error" in result:
        return jsonify(result), 404

    return jsonify(result)


@app.route("/api/critical")
def critical():

    ranking = find_critical_facilities()

    return jsonify([
        {
            "facility": name,
            "impact_score": score
        }
        for name, score in ranking
    ])


if __name__ == "__main__":
    app.run(debug=True, port=5000)
