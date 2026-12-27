import json

from flask import Blueprint, jsonify

from backend.database import get_db


results_routes = Blueprint(
    "results_routes",
    __name__
)


def decode_json(value):

    try:
        return json.loads(value or "{}")

    except (TypeError, ValueError):
        return {}


@results_routes.get("/api/evidence")
def get_evidence():

    with get_db() as db:

        rows = db.execute("""
            SELECT
                test_results.*,
                endpoints.path,
                endpoints.method
            FROM test_results
            JOIN endpoints
                ON test_results.endpoint_id = endpoints.id
            ORDER BY test_results.id DESC
        """).fetchall()

    evidence = []

    for row in rows:

        item = dict(row)

        item["request_data"] = decode_json(
            item["request_data"]
        )

        item["response_data"] = decode_json(
            item["response_data"]
        )

        evidence.append(item)

    return jsonify({
        "success": True,
        "evidence": evidence
    })


@results_routes.get("/api/findings/<int:finding_id>")
def get_finding(finding_id):

    with get_db() as db:

        row = db.execute("""
            SELECT
                findings.*,
                test_results.status_code,
                test_results.response_data,
                test_results.request_data,
                endpoints.path,
                endpoints.method
            FROM findings
            JOIN test_results
                ON findings.result_id = test_results.id
            JOIN endpoints
                ON test_results.endpoint_id = endpoints.id
            WHERE findings.id = ?
        """, (finding_id,)).fetchone()

    if row is None:

        return jsonify({
            "success": False,
            "error": "Finding not found"
        }), 404

    finding = dict(row)

    finding["response_data"] = decode_json(
        finding["response_data"]
    )

    finding["request_data"] = decode_json(
        finding["request_data"]
    )

    return jsonify({
        "success": True,
        "finding": finding
    })


@results_routes.get("/api/scans/<int:scan_id>/results")
def get_scan_results(scan_id):

    with get_db() as db:

        scan = db.execute("""
            SELECT * FROM scans WHERE id = ?
        """, (scan_id,)).fetchone()

        if scan is None:

            return jsonify({
                "success": False,
                "error": "Scan not found"
            }), 404

        rows = db.execute("""
            SELECT
                test_results.*,
                endpoints.path,
                endpoints.method
            FROM test_results
            JOIN endpoints
                ON test_results.endpoint_id = endpoints.id
            WHERE test_results.scan_id = ?
            ORDER BY test_results.id
        """, (scan_id,)).fetchall()

    results = []

    for row in rows:

        item = dict(row)

        item["request_data"] = decode_json(
            item["request_data"]
        )

        item["response_data"] = decode_json(
            item["response_data"]
        )

        results.append(item)

    return jsonify({
        "success": True,
        "scan": dict(scan),
        "results": results
    })
