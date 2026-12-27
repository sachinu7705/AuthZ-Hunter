import csv
import json

from io import BytesIO, StringIO
from collections import Counter
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak
)

from backend.database import get_db


def decode_json(value):

    try:
        return json.loads(value or "{}")

    except (ValueError, TypeError):
        return {}


from authz_hunter.engine.http_client import redact


def get_report_data(scan_id):

    with get_db() as db:

        scan = db.execute("""
            SELECT *
            FROM scans
            WHERE id = ?
        """, (scan_id,)).fetchone()

        if scan is None:
            raise ValueError("Scan not found")

        results = db.execute("""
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

        findings = db.execute("""
            SELECT
                findings.*,
                endpoints.path,
                endpoints.method
            FROM findings
            JOIN test_results
                ON findings.result_id = test_results.id
            JOIN endpoints
                ON test_results.endpoint_id = endpoints.id
            WHERE findings.scan_id = ?
            ORDER BY findings.id
        """, (scan_id,)).fetchall()

    result_list = []

    for row in results:

        item = dict(row)

        item["request_data"] = redact(
            decode_json(item["request_data"])
        )

        item["response_data"] = redact(
            decode_json(item["response_data"])
        )

        result_list.append(item)

    finding_list = [
        dict(row) for row in findings
    ]

    verdicts = Counter(
        item["verdict"] for item in result_list
    )

    severities = Counter(
        item["severity"] for item in finding_list
    )

    baselines = [
        item for item in result_list
        if (item["response_data"].get("verification") or {}).get("assessment_stage") == "baseline"
    ]

    baseline_only = bool(result_list) and (
        len(baselines) == len(result_list)
    )

    valid_baselines = sum(
        (item["response_data"].get("verification") or {}).get("baseline_valid") is True
        for item in baselines
    )

    limitations = [
        "Results apply only to the recorded assessment scope.",
        "Automated findings require manual verification."
    ]

    if baseline_only:
        limitations.extend([
            "Authorized baseline checks only.",
            "Cross-account authorization is not assessed.",
            "Baseline success does not prove API security."
        ])

    return {
        "application": "AuthZ Hunter",
        "assessment_mode": (
            "baseline" if baseline_only
            else "authorization"
        ),
        "limitations": limitations,

        "generated_at": datetime.now(
            timezone.utc
        ).isoformat(),

        "scan": dict(scan),

        "summary": {
            "total": len(result_list),
            "baseline_checks": len(baselines),
            "valid_baselines": valid_baselines,
            "failed_baselines": len(baselines) - valid_baselines,
            "authorization_tests": len(result_list) - len(baselines),
            "passed": verdicts["passed"],
            "vulnerable": verdicts["vulnerable"],
            "review": verdicts["review"],
            "error": verdicts["error"],
            "skipped": verdicts["skipped"],
            "findings": len(finding_list)
        },

        "severity": {
            level: severities[level]
            for level in [
                "critical",
                "high",
                "medium",
                "low",
                "info"
            ]
        },

        "findings": finding_list,

        "results": result_list
    }


# JSON Export

def generate_json_report(data):

    return BytesIO(
        json.dumps(
            data,
            indent=4,
            ensure_ascii=False
        ).encode("utf-8")
    )


# CSV Export

def safe_csv_cell(value):

    if isinstance(value, str):

        if value.lstrip().startswith(
            ("=", "+", "-", "@")
        ):
            return "'" + value

    return value


def generate_csv_report(data):

    output = StringIO()

    writer = csv.writer(output)

    writer.writerow([
        "Scan ID",
        "Assessment Mode",
        "Identity",
        "Baseline Valid",
        "Endpoint",
        "Method",
        "Test Type",
        "Verdict",
        "HTTP Status",
        "Duration (ms)",
        "Reason",
        "Severity",
        "Remediation"
    ])

    findings = {
        item["result_id"]: item
        for item in data["findings"]
    }

    for result in data["results"]:

        finding = findings.get(result["id"], {})

        evidence = result["response_data"]

        row = [
            data["scan"]["id"],
            data.get("assessment_mode", "authorization"),
            result["request_data"].get("identity", ""),
            (evidence.get("verification") or {}).get(
                "baseline_valid", ""
            ),

            result["request_data"].get(
                "path",
                result["path"]
            ),

            result["method"],
            result["test_type"],
            result["verdict"],
            result["status_code"],
            result["duration_ms"],
            evidence.get("reason", ""),
            finding.get("severity", ""),
            finding.get("remediation", "")
        ]

        writer.writerow([
            safe_csv_cell(value)
            for value in row
        ])

    return BytesIO(
        output.getvalue().encode("utf-8-sig")
    )


# PDF Export

def generate_pdf_report(data):

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=40,
        leftMargin=40,
        topMargin=50,
        bottomMargin=50,
        title="AuthZ Hunter Security Assessment",
        author="AuthZ Hunter"
    )

    styles = getSampleStyleSheet()

    styles["Title"].textColor = colors.HexColor(
        "#102530"
    )

    styles["Heading1"].textColor = colors.HexColor(
        "#0088b3"
    )

    styles["Heading2"].textColor = colors.HexColor(
        "#102530"
    )

    story = []

    def text(value, style="BodyText"):

        story.append(
            Paragraph(
                escape(str(value)),
                styles[style]
            )
        )

        story.append(Spacer(1, 8))

    def heading(value):

        text(value, "Heading1")

    def report_table(rows, widths):

        cells = [
            [
                Paragraph(
                    escape(str(cell)),
                    styles["BodyText"]
                )
                for cell in row
            ]
            for row in rows
        ]

        table = Table(
            cells,
            colWidths=widths,
            repeatRows=1
        )

        table.setStyle(TableStyle([

            (
                "BACKGROUND",
                (0, 0), (-1, 0),
                colors.HexColor("#dcebf3")
            ),

            (
                "ROWBACKGROUNDS",
                (0, 1), (-1, -1),
                [
                    colors.white,
                    colors.HexColor("#f2f7fa")
                ]
            ),

            (
                "GRID",
                (0, 0), (-1, -1),
                0.4,
                colors.HexColor("#cbd5e1")
            ),

            ("VALIGN", (0, 0), (-1, -1), "TOP"),

            ("TOPPADDING", (0, 0), (-1, -1), 8),

            ("BOTTOMPADDING", (0, 0), (-1, -1), 8)

        ]))

        story.append(table)

        story.append(Spacer(1, 15))

    scan = data["scan"]

    summary = data["summary"]
    baseline_only = data.get("assessment_mode") == "baseline"

    # Cover Page

    story.append(Spacer(1, 100))

    text("AUTHZ HUNTER", "Title")

    text(
        (
            "Authorized Baseline Assessment"
            if baseline_only
            else "API Authorization Security Assessment"
        ),
        "Heading1"
    )

    story.append(Spacer(1, 30))

    text(f"Assessment ID: {scan['id']}")

    text(f"Target: {scan['target']}")

    text(f"Scan status: {scan['status']}")

    text(f"Generated: {data['generated_at']}")

    text("Assessment scope: Authorized local API lab")

    text("Classification: Confidential")

    story.append(Spacer(1, 30))

    text(
        "Authorized baseline validation of local API resources."
        if baseline_only else
        "Automated API authorization vulnerability assessment."
    )

    story.append(PageBreak())

    # Executive Summary

    heading("1. Executive Summary")

    if baseline_only:
        text(
            f"The assessment completed "
            f"{summary['baseline_checks']} authorized baseline "
            f"checks, with {summary['valid_baselines']} valid "
            f"responses and {summary['failed_baselines']} failures."
        )

        report_table([
            ["Metric", "Result"],
            ["Baseline Checks", summary["baseline_checks"]],
            ["Valid Baselines", summary["valid_baselines"]],
            ["Failed Baselines", summary["failed_baselines"]],
            ["Authorization Tests", summary["authorization_tests"]],
            ["Recorded Findings", summary["findings"]]
        ], [300, 190])

    else:
        text(
            f"The assessment executed "
            f"{summary['authorization_tests']} authorization tests "
            f"and recorded {summary['findings']} findings."
        )

        report_table([
            ["Metric", "Result"],
            ["Authorization Tests", summary["authorization_tests"]],
            ["Passed", summary["passed"]],
            ["Vulnerable", summary["vulnerable"]],
            ["Review Required", summary["review"]],
            ["Errors", summary["error"]],
            ["Skipped", summary["skipped"]]
        ], [300, 190])

    heading("2. Severity Distribution")

    report_table(
        [["Severity", "Findings"]] + [
            [level.upper(), count]
            for level, count in data["severity"].items()
        ],
        [300, 190]
    )

    heading("3. Assessment Methodology")

    text(
        "Registered identities were authenticated and "
        "their own resources were checked for valid responses. "
        "Only authorized baseline evidence was collected."
        if baseline_only else
        "Authorization checks compare authorized "
        "baseline responses with candidate responses. "
        "Protected-field tests additionally verify "
        "stored state and cleanup where applicable."
    )

    text(
        "Automated findings require manual validation. "
        "Passing a test does not establish that the "
        "entire application is secure."
    )

    if not baseline_only:
        story.append(PageBreak())

    # Vulnerability Findings

    heading("4. Vulnerability Findings")

    if not data["findings"]:

        text(
            "Vulnerability detection was not performed in baseline mode."
            if baseline_only else
            "No vulnerability findings were recorded."
        )

    for index, finding in enumerate(
        data["findings"], start=1
    ):

        text(
            f"4.{index} {finding['title']}",
            "Heading2"
        )

        text(
            f"Severity: {finding['severity'].upper()}"
        )

        text(f"Category: {finding['category']}")

        text(
            f"Endpoint: {finding['method']} "
            f"{finding['path']}"
        )

        text(
            f"Description: {finding['description']}"
        )

        text(
            f"Remediation: {finding['remediation']}"
        )

        text(
            "Verification: "
            + (
                "Manually verified"
                if finding["verified"]
                else "Manual verification pending"
            )
        )

        story.append(Spacer(1, 15))

    # Test Results

    heading("5. Security Test Results")

    rows = [
        ["Endpoint", "Identity", "HTTP", "Result"]
    ]

    for result in data["results"]:

        rows.append([
            result["request_data"].get(
                "path",
                result["path"]
            ),

            result["request_data"].get("identity", "-"),

            result["status_code"] or "-",

            (
                "BASELINE VALID"
                if (result["response_data"].get("verification") or {}).get("baseline_valid") is True
                else "BASELINE FAILED"
            ) if baseline_only else result["verdict"].upper()
        ])

    report_table(
        rows,
        [220, 110, 50, 110]
    )

    # Evidence

    if not baseline_only:
        story.append(PageBreak())

    heading("6. Request and Response Evidence")

    for result in data["results"]:

        evidence = result["response_data"]

        text(
            f"Evidence #{result['id']} - "
            f"{result['test_type']}",
            "Heading2"
        )

        text(
            f"Endpoint: {result['method']} "
            f"{result['request_data'].get('path', result['path'])}"
        )

        text(f"Verdict: {result['verdict']}")

        text(
            f"Reason: {evidence.get('reason', '')}"
        )

        for key, label in [

            ("baseline", "Authorized Baseline"),

            ("candidate", "Test Candidate"),

            ("verification", "State Verification"),

            ("cleanup", "Cleanup Verification")

        ]:

            response = evidence.get(key)

            if response is None or response == {}:
                continue

            text(label, "Heading3")

            content = json.dumps(
                response,
                ensure_ascii=False,
                indent=2
            )

            if len(content) > 5000:

                content = (
                    content[:5000]
                    + "\n[Truncated in PDF; see JSON export]"
                )

            from reportlab.platypus import Preformatted

            story.append(
                Preformatted(
                    content,
                    styles["Code"],
                    maxLineLength=95
                )
            )

            story.append(Spacer(1, 8))

        story.append(Spacer(1, 15))

    heading("7. Assessment Limitations")

    for limitation in data.get("limitations", []):
        text("- " + limitation)

    heading("8. Conclusion")

    text(
        "Baseline validation establishes that the recorded "
        "authorized resource requests returned expected responses. "
        "It does not establish authorization enforcement."
        if baseline_only else
        "Prioritize confirmed authorization weaknesses, "
        "apply server-side access controls and repeat "
        "the assessment after remediation."
    )

    text(
        "This report represents the recorded scan scope "
        "and is not a complete security certification."
    )

    def footer(canvas, doc):

        canvas.saveState()

        canvas.setStrokeColor(
            colors.HexColor("#cbd5e1")
        )

        canvas.line(40, 38, 555, 38)

        canvas.setFont("Helvetica", 8)

        canvas.drawString(
            40, 25,
            "AuthZ Hunter | Confidential"
        )

        canvas.drawRightString(
            555, 25,
            f"Page {doc.page}"
        )

        canvas.restoreState()

    document.build(
        story,
        onFirstPage=footer,
        onLaterPages=footer
    )

    buffer.seek(0)

    return buffer
