from backend.routes.identities import identity_routes
from backend.routes.api_import import api_import
from backend.routes.scanner import scanner_routes
from backend.routes.results import results_routes
from backend.routes.reports import report_routes
from backend.routes.settings import settings_routes
from backend.routes.targets import target_routes
from backend.routes.crapi import crapi_routes

from flask import Flask, jsonify
from flask_cors import CORS

from backend.config import (
    APP_NAME,
    APP_VERSION,
    ALLOWED_ORIGINS,
    HOST,
    PORT,
)

from backend.database import get_db, init_db


def create_app():
    app = Flask(__name__)

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": ALLOWED_ORIGINS
            }
        }
    )

    init_db()

    @app.get("/api/health")
    def health():
        with get_db() as db:
            db.execute("SELECT 1").fetchone()

        return jsonify({
            "success": True,
            "application": APP_NAME,
            "version": APP_VERSION,
            "status": "online",
            "database": "connected",
            "local_targets_only": True
        })

    @app.get("/api/dashboard")
    def dashboard():
        with get_db() as db:
            endpoints = db.execute(
                "SELECT COUNT(*) FROM endpoints"
            ).fetchone()[0]

            identities = db.execute(
                "SELECT COUNT(*) FROM identities"
            ).fetchone()[0]

            scans = db.execute(
                "SELECT COUNT(*) FROM scans"
            ).fetchone()[0]

            recorded_checks = db.execute(
                "SELECT COUNT(*) FROM test_results"
            ).fetchone()[0]

            baseline_checks = db.execute("""
                SELECT COUNT(*) FROM test_results
                WHERE test_type = 'Authorized Baseline'
            """).fetchone()[0]

            results = recorded_checks - baseline_checks

            passed = db.execute("""
                SELECT COUNT(*) FROM test_results
                WHERE verdict = 'passed'
                AND test_type != 'Authorized Baseline'
            """).fetchone()[0]

            historical_findings = db.execute(
                "SELECT COUNT(*) FROM findings"
            ).fetchone()[0]

            unique_rows = db.execute("""
                SELECT MAX(f.id) AS id
                FROM findings AS f
                JOIN test_results AS r
                    ON r.id = f.result_id
                JOIN endpoints AS e
                    ON e.id = r.endpoint_id
                JOIN scans AS s
                    ON s.id = f.scan_id
                GROUP BY s.target, e.method,
                         e.path, f.category
            """).fetchall()

            unique_ids = [row["id"] for row in unique_rows]

            findings = len(unique_ids)

            severity = {
                "critical": 0,
                "high": 0,
                "medium": 0,
                "low": 0,
                "info": 0
            }

            recent_findings = []

            if unique_ids:
                placeholders = ",".join(
                    "?" for _ in unique_ids
                )

                for row in db.execute(
                    f"""
                    SELECT severity, COUNT(*) AS count
                    FROM findings
                    WHERE id IN ({placeholders})
                    GROUP BY severity
                    """,
                    unique_ids
                ):
                    severity[row["severity"]] = row["count"]

                recent_findings = [
                    dict(row) for row in db.execute(
                        f"""
                        SELECT id, title, severity,
                               category, verified, created_at
                        FROM findings
                        WHERE id IN ({placeholders})
                        ORDER BY id DESC
                        LIMIT 10
                        """,
                        unique_ids
                    )
                ]

            tested = db.execute("""
                SELECT COUNT(DISTINCT endpoint_id)
                FROM test_results
                WHERE verdict IN (
                    'passed', 'vulnerable', 'review'
                )
                AND test_type != 'Authorized Baseline'
            """).fetchone()[0]

            baseline_endpoints = db.execute("""
                SELECT COUNT(DISTINCT endpoint_id)
                FROM test_results
                WHERE test_type = 'Authorized Baseline'
                AND verdict = 'review'
            """).fetchone()[0]

            target_statistics = [
                dict(row) for row in db.execute("""
                    SELECT
                        s.target,
                        COUNT(DISTINCT s.id) AS scans,
                        SUM(CASE
                            WHEN r.test_type = 'Authorized Baseline'
                            THEN 1 ELSE 0
                        END) AS baseline_checks,
                        SUM(CASE
                            WHEN r.test_type != 'Authorized Baseline'
                            THEN 1 ELSE 0
                        END) AS authorization_tests
                    FROM scans AS s
                    LEFT JOIN test_results AS r
                        ON r.scan_id = s.id
                    GROUP BY s.target
                """)
            ]

            methods = [
                dict(row) for row in db.execute("""
                    SELECT method, COUNT(*) AS count
                    FROM endpoints
                    GROUP BY method
                    ORDER BY method
                """)
            ]

            identity_list = [
                dict(row) for row in db.execute("""
                    SELECT id, name, role, auth_type
                    FROM identities
                    ORDER BY id
                """)
            ]

            latest_scan = db.execute("""
                SELECT id, target, status, started_at
                FROM scans
                ORDER BY id DESC
                LIMIT 1
            """).fetchone()

        coverage = round(
            tested / endpoints * 100, 1
        ) if endpoints else 0

        return jsonify({
            "success": True,
            "statistics": {
                "endpoints": endpoints,
                "identities": identities,
                "scans": scans,
                "tests": results,
                "recorded_checks": recorded_checks,
                "baseline_checks": baseline_checks,
                "baseline_endpoints": baseline_endpoints,
                "historical_findings": historical_findings,
                "passed": passed,
                "findings": findings,
                "coverage": coverage
            },
            "target_statistics": target_statistics,
            "severity": severity,
            "methods": methods,
            "identities": identity_list,
            "recent_findings": recent_findings,
            "latest_scan": (
                dict(latest_scan) if latest_scan else None
            )
        })

    @app.get("/api/endpoints")
    def endpoints():

        with get_db() as db:

            rows = db.execute("""
                SELECT
                    endpoints.*,
                    api_specs.name AS api_name,
                    api_specs.base_url
                FROM endpoints
                JOIN api_specs
                    ON endpoints.spec_id = api_specs.id
                ORDER BY endpoints.id
            """).fetchall()

        return jsonify({
            "success": True,
            "endpoints": [dict(row) for row in rows]
        })


    @app.get("/api/findings")
    def findings():
        with get_db() as db:
            rows = db.execute("""
                SELECT * FROM findings ORDER BY id DESC
            """).fetchall()

        return jsonify({
            "success": True,
            "findings": [dict(row) for row in rows]
        })

    @app.get("/api/scans")
    def scans():

        with get_db() as db:

            rows = db.execute("""
                SELECT
                    s.*,

                    (
                        SELECT COUNT(*)
                        FROM test_results
                        WHERE scan_id = s.id
                    ) AS total_tests,

                    (
                        SELECT COUNT(*)
                        FROM test_results
                        WHERE scan_id = s.id
                        AND verdict = 'passed'
                    ) AS passed,

                    (
                        SELECT COUNT(*)
                        FROM test_results
                        WHERE scan_id = s.id
                        AND verdict = 'vulnerable'
                    ) AS vulnerable,

                    (
                        SELECT COUNT(*)
                        FROM test_results
                        WHERE scan_id = s.id
                        AND verdict = 'review'
                    ) AS review,

                    (
                        SELECT COUNT(*)
                        FROM test_results
                        WHERE scan_id = s.id
                        AND verdict = 'error'
                    ) AS errors,

                    (
                        SELECT COUNT(*)
                        FROM findings
                        WHERE scan_id = s.id
                    ) AS findings

                FROM scans AS s
                ORDER BY s.id DESC

            """).fetchall()

        return jsonify({
            "success": True,
            "scans": [dict(row) for row in rows]
        })

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "success": False,
            "error": "Endpoint not found"
        }), 404

    @app.errorhandler(500)
    def server_error(error):
        return jsonify({
            "success": False,
            "error": "Internal server error"
        }), 500

    return app


app = create_app()

app.config["MAX_CONTENT_LENGTH"] = 3 * 1024 * 1024
app.register_blueprint(api_import)
app.register_blueprint(identity_routes)
app.register_blueprint(scanner_routes)
app.register_blueprint(results_routes)
app.register_blueprint(report_routes)
app.register_blueprint(settings_routes)
app.register_blueprint(target_routes)
app.register_blueprint(crapi_routes)

from backend.routes.manual_evidence import manual_evidence_routes
app.register_blueprint(manual_evidence_routes)


if __name__ == "__main__":
    print("=" * 50)
    print(" AUTHZ HUNTER - API SECURITY TESTER")
    print(f" Version: {APP_VERSION}")
    print(f" Backend: http://{HOST}:{PORT}")
    print("=" * 50)

    app.run(
        host=HOST,
        port=PORT,
        debug=False
    )
