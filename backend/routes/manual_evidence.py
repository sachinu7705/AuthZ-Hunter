from flask import Blueprint, jsonify, request

from backend.services.manual_evidence import (
    get_manual_evidence,
    save_manual_evidence
)

manual_evidence_routes = Blueprint(
    "manual_evidence_routes",
    __name__
)


@manual_evidence_routes.get("/api/manual-evidence")
def list_manual_evidence():
    return jsonify({
        "success": True,
        "records": get_manual_evidence(),
        "assessment_mode": "manual",
        "automated_detection": False
    })


@manual_evidence_routes.post("/api/manual-evidence")
def create_manual_evidence():

    if request.content_length and request.content_length > 32768:
        return jsonify({
            "success": False,
            "error": "Observation too large"
        }), 413

    try:
        observation_id = save_manual_evidence(
            request.get_json(silent=True)
        )

        return jsonify({
            "success": True,
            "id": observation_id,
            "verification_status": "pending_review"
        }), 201

    except ValueError as error:
        return jsonify({
            "success": False,
            "error": str(error)
        }), 400


@manual_evidence_routes.get("/api/manual-evidence/export/<fmt>")
def export_manual_evidence(fmt):

    import io
    import csv
    import json

    from flask import send_file
    from xml.sax.saxutils import escape

    records = get_manual_evidence()

    limitation = (
        "Manual observations only. Severity is provisional. "
        "Independent review remains pending."
    )

    if fmt == "json":

        output = io.BytesIO(json.dumps({
            "assessment_mode": "manual",
            "automated_detection": False,
            "limitations": [limitation],
            "records": records
        }, indent=2).encode("utf-8"))

        mimetype = "application/json"

    elif fmt == "csv":

        buffer = io.StringIO()

        fields = [
            "finding_id", "title", "category",
            "severity", "description", "remediation",
            "source", "verification_status"
        ]

        writer = csv.DictWriter(
            buffer,
            fieldnames=fields
        )

        writer.writeheader()

        for record in records:
            row = {}

            for field in fields:
                value = str(record.get(field, ""))

                if value.lstrip().startswith(("=", "+", "-", "@")):
                    value = "'" + value

                row[field] = value

            writer.writerow(row)

        output = io.BytesIO(buffer.getvalue().encode("utf-8-sig"))
        mimetype = "text/csv"

    elif fmt == "pdf":

        from reportlab.platypus import (
            SimpleDocTemplate, Paragraph, Spacer
        )

        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib.pagesizes import A4

        output = io.BytesIO()
        styles = getSampleStyleSheet()

        story = [
            Paragraph("AuthZ Hunter - Manual Assessment", styles["Title"]),
            Paragraph(limitation, styles["BodyText"]),
            Spacer(1, 12)
        ]

        for record in records:

            story.append(Paragraph(
                escape(record["finding_id"] + " - " + record["title"]),
                styles["Heading2"]
            ))

            for field in (
                "category", "severity", "description",
                "remediation", "source", "verification_status"
            ):
                story.append(Paragraph(
                    escape(field.replace("_", " ").title()
                           + ": " + str(record.get(field, ""))),
                    styles["BodyText"]
                ))

            story.append(Spacer(1, 12))

        SimpleDocTemplate(output, pagesize=A4).build(story)

        mimetype = "application/pdf"

    else:
        return jsonify({
            "success": False,
            "error": "Unsupported format"
        }), 400

    output.seek(0)

    return send_file(
        output,
        mimetype=mimetype,
        as_attachment=True,
        download_name=f"Manual-Assessment.{fmt}"
    )


@manual_evidence_routes.get("/api/remediation/status")
def remediation_status():
    import json
    from pathlib import Path

    reports_dir = Path(__file__).resolve().parents[2] / "reports"
    legacy_path = reports_dir / "defensive-verification" / "audit-summary.json"
    runtime_path = reports_dir / "automated-runtime-verification.json"

    fields = (
        "container_health",
        "runtime_controls_passed",
        "runtime_controls_total",
        "valid_baselines",
        "total_baselines",
        "allowed_audit_events",
        "denied_audit_events",
        "generated_at"
    )

    common = {
        "success": True,
        "assessment_mode": "defensive_verification",
        "automated_vulnerability_detection": False
    }

    def read_report(path):
        try:
            record = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return None, False
        except (OSError, UnicodeError, ValueError):
            return None, True
        if not isinstance(record, dict) or not record.get("generated_at"):
            return None, True
        return record, False

    # Prefer the existing detailed report, when valid.
    record, legacy_invalid = read_report(legacy_path)
    if record is not None:
        return jsonify({
            **common,
            "status": "available",
            "report_source": "defensive_verification",
            "verification": {key: record.get(key) for key in fields}
        }), 200

    # Fall back to the report produced by verify_crapi_runtime.py.
    record, runtime_invalid = read_report(runtime_path)
    if record is not None:
        checks = record.get("checks")
        if isinstance(checks, dict):
            health = checks.get("container_healthy")
            verification = {
                "container_health": (
                    "healthy" if health is True else
                    "Not confirmed" if health is False else None
                ),
                "runtime_controls_passed": None,
                "runtime_controls_total": None,
                "valid_baselines": None,
                "total_baselines": None,
                "allowed_audit_events": record.get("allowed_audit_events"),
                "denied_audit_events": record.get("denied_audit_events"),
                "generated_at": record.get("generated_at")
            }

            return jsonify({
                **common,
                "status": "available",
                "report_source": "automated_runtime_verification",
                "verification": verification,
                "checks": checks,
                "verdict": record.get("verdict")
            }), 200
        runtime_invalid = True

    invalid = legacy_invalid or runtime_invalid
    return jsonify({
        **common,
        "status": "invalid_report" if invalid else "not_available",
        "verification": None,
        "message": (
            "Verification evidence could not be read or is invalid."
            if invalid else "No verification evidence has been recorded."
        )
    }), 200
