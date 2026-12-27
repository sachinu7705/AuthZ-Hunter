import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

def docker(*args):
    return subprocess.check_output(
        ["sudo", "docker", *args],
        stderr=subprocess.STDOUT,
        text=True
    ).strip()

try:
    image = docker(
        "inspect", "crapi-identity",
        "--format", "{{.Config.Image}}"
    )

    health = docker(
        "inspect", "crapi-identity",
        "--format", "{{.State.Health.Status}}"
    )

    logs = docker("logs", "crapi-identity")

except subprocess.CalledProcessError:
    print("ERROR: Unable to inspect the local crAPI service")
    raise SystemExit(2)

checks = {
    "expected_patched_image": (
        image == "authz-hunter/crapi-identity:ownership-fixed-audited"
    ),
    "container_healthy": health == "healthy",
    "runtime_policy_passed": (
        "AUTHZ_RUNTIME_POLICY_CHECK PASS controls=5" in logs
    ),
    "no_reported_policy_check_failure": (
        "Authorization runtime policy check failed" not in logs
    )
}

passed = all(checks.values())

report = {
    "generated_at": datetime.now(timezone.utc).isoformat(),
    "assessment_mode": "automated_defensive_runtime_verification",
    "checks": checks,
    "allowed_audit_events": logs.count(
        "AUTHZ_ACCESS_DECISION outcome=allow"
    ),
    "denied_audit_events": logs.count(
        "AUTHZ_ACCESS_DECISION outcome=deny"
    ),
    "verdict": "passed" if passed else "review",
    "automated_live_vulnerability_detection": False
}

output = Path("reports/automated-runtime-verification.json")
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(report, indent=2))

print(json.dumps(report, indent=2))
print("Report saved:", output)

raise SystemExit(0 if passed else 1)
