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

    path = (
        Path(__file__).resolve().parents[2]
        / "reports/defensive-verification/audit-summary.json"
    )

    if not path.is_file():
        return jsonify({
            "success": False,
            "error": "Verification evidence unavailable"
        }), 404

    record = json.loads(path.read_text())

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

    return jsonify({
        "success": True,
        "verification": {
            key: record.get(key)
            for key in fields
        },
        "assessment_mode": "defensive_verification",
        "automated_vulnerability_detection": False
    })
