import json

from backend.database import get_db


LAB_URL = "http://127.0.0.1:8000"

ALLOWED_TARGETS = {
    "http://127.0.0.1:8000",
    "http://127.0.0.1:8888"
}


FINDING_DETAILS = {

    "BOLA": {
        "title": "Broken Object Level Authorization",
        "severity": "high",
        "remediation": (
            "Validate resource ownership on every "
            "object access request."
        )
    },

    "BFLA": {
        "title": "Broken Function Level Authorization",
        "severity": "high",
        "remediation": (
            "Enforce server-side role and permission checks."
        )
    },

    "Mass Assignment": {
        "title": "Unauthorized Protected Field Modification",
        "severity": "high",
        "remediation": (
            "Use explicit field allowlists and prevent "
            "clients from modifying protected properties."
        )
    },

    "Unauthenticated": {
        "title": "Missing Authentication",
        "severity": "high",
        "remediation": (
            "Require valid authentication before "
            "returning protected resources."
        )
    }
}


def resolve_endpoint(db, result, target=LAB_URL):

    if target not in ALLOWED_TARGETS:
        raise ValueError("Unsupported scan target")

    path = result.get(
        "endpoint_template",
        result["path"]
    )

    if target == LAB_URL:

        if path.endswith("/orders/101"):

            path = path.replace(
                "/101",
                "/{id}"
            )

    row = db.execute("""
        SELECT endpoints.id
        FROM endpoints
        JOIN api_specs
            ON endpoints.spec_id = api_specs.id
        WHERE api_specs.base_url = ?
          AND UPPER(endpoints.method) = ?
          AND endpoints.path = ?
        ORDER BY endpoints.id DESC
        LIMIT 1
    """, (
        target,
        result["method"].upper(),
        path
    )).fetchone()

    if row is None:

        raise ValueError(
            f"Endpoint not imported: {path}. "
            f"Import the specification for {target} first."
        )

    return row["id"]


def save_scan(results, target=LAB_URL):

    if not isinstance(results, list) or not results:
        raise ValueError("No assessment results supplied")

    for result in results:

        verification = result.get("verification") or {}

        if verification.get("assessment_stage") == "baseline":
            if (
                result.get("verdict") not in ("review", "error")
                or result.get("candidate")
                or result.get("test_type") != "Authorized Baseline"
            ):
                raise ValueError(
                    "Invalid baseline assessment classification"
                )


        if (
            result.get("assessment_mode") == "simulation"
            or result.get("live_finding") is False
            or verification.get("assessment_stage") == "simulation"
        ):
            raise ValueError(
                "Simulated results cannot be stored as live findings"
            )

    if target not in ALLOWED_TARGETS:

        raise ValueError(
            "Unsupported scan target"
        )

    with get_db() as db:

        scan = db.execute("""
            INSERT INTO scans (
                target,
                status,
                started_at,
                completed_at
            )
            VALUES (
                ?,
                'completed',
                CURRENT_TIMESTAMP,
                CURRENT_TIMESTAMP
            )
        """, (target,))

        scan_id = scan.lastrowid

        for result in results:

            endpoint_id = resolve_endpoint(
                db,
                result,
                target
            )

            evidence = {
                "reason": result.get("reason"),
                "similarity": result.get("similarity"),
                "baseline": result.get("baseline"),
                "candidate": result.get("candidate"),
                "verification": result.get("verification"),
                "cleanup": result.get("cleanup")
            }

            cursor = db.execute("""
                INSERT INTO test_results (
                    scan_id,
                    endpoint_id,
                    identity_id,
                    test_type,
                    verdict,
                    status_code,
                    duration_ms,
                    request_data,
                    response_data
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                scan_id,
                endpoint_id,
                result.get("identity_id"),
                result["test_type"],
                result["verdict"],
                result.get("status_code"),
                result.get("duration_ms", 0),
                json.dumps({
                    "method": result["method"],
                    "path": result["path"],
                    "identity": result.get(
                        "identity",
                        "Fixed lab identity"
                    )
                }),
                json.dumps(evidence)
            ))

            result_id = cursor.lastrowid

            if result["verdict"] == "vulnerable":

                details = FINDING_DETAILS.get(
                    result["test_type"],
                    {}
                )

                db.execute("""
                    INSERT INTO findings (
                        scan_id,
                        result_id,
                        title,
                        category,
                        severity,
                        description,
                        remediation,
                        verified
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    scan_id,
                    result_id,
                    details.get(
                        "title",
                        result["test_type"]
                    ),
                    result["test_type"],
                    details.get("severity", "medium"),
                    result["reason"],
                    details.get("remediation", ""),
                    0
                ))

    return scan_id

