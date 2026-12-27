import json
from pathlib import Path

import typer
import requests


app = typer.Typer(
    help="AuthZ Hunter - API Authorization Security Tester"
)

API_URL = "http://127.0.0.1:5000/api"

SEVERITIES = {
    "info": 0,
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4
}


@app.command()
def health():

    try:
        response = requests.get(
            API_URL + "/health",
            timeout=10
        )

        response.raise_for_status()

        typer.echo(
            json.dumps(response.json(), indent=2)
        )

    except requests.RequestException:
        typer.echo("Backend unavailable", err=True)
        raise typer.Exit(2)


@app.command()
def scan(
    output: Path = typer.Option(
        Path("reports/cli-scan.json"),
        "--output",
        "-o"
    ),
    fail_on: str = typer.Option(
        "high",
        "--fail-on"
    )
):

    if fail_on not in SEVERITIES:
        typer.echo("Invalid severity threshold", err=True)
        raise typer.Exit(2)

    try:
        response = requests.post(
            API_URL + "/engine/run",
            json={
                "target": "sample",
                "modules": [
                    "bola",
                    "bfla",
                    "mass_assignment",
                    "unauthenticated"
                ]
            },
            timeout=400
        )

        response.raise_for_status()

        data = response.json()

        if not data.get("success"):
            raise ValueError("Scan failed")

        scan_id = data["scan_id"]

        report = requests.get(
            API_URL + f"/reports/{scan_id}",
            timeout=30
        )

        report.raise_for_status()

        report_data = report.json()

        output.parent.mkdir(
            parents=True,
            exist_ok=True
        )

        output.write_text(
            json.dumps(report_data, indent=2),
            encoding="utf-8"
        )

        typer.echo(
            json.dumps(data["summary"], indent=2)
        )

        typer.echo(f"Report saved: {output}")

        findings = report_data.get("findings")

        if findings is None:
            findings = report_data.get(
                "report", {}
            ).get("findings")

        if not isinstance(findings, list):
            raise ValueError("Invalid findings response")

        if data["summary"].get("error", 0):
            raise typer.Exit(2)

        for finding in findings:

            severity = finding.get("severity")

            if severity not in SEVERITIES:
                raise ValueError("Unknown finding severity")

            if SEVERITIES[severity] >= SEVERITIES[fail_on]:
                raise typer.Exit(1)

    except (
        requests.RequestException,
        ValueError,
        KeyError,
        OSError
    ) as error:

        typer.echo(
            f"CLI execution failed: {type(error).__name__}",
            err=True
        )

        raise typer.Exit(2)



@app.command()
def baseline(
    owner_id: int = typer.Option(
        ..., "--owner-id", min=1
    ),
    candidate_id: int = typer.Option(
        ..., "--candidate-id", min=1
    ),
    output: Path = typer.Option(
        Path("reports/crapi-baseline.json"),
        "--output",
        "-o"
    )
):
    """Run authorized crAPI baseline checks."""

    if owner_id == candidate_id:
        typer.echo(
            "Select two different identities.",
            err=True
        )
        raise typer.Exit(2)

    try:
        with requests.Session() as session:

            session.trust_env = False

            response = session.post(
                API_URL + "/crapi/baseline",
                json={
                    "owner_id": owner_id,
                    "candidate_id": candidate_id
                },
                timeout=400,
                allow_redirects=False
            )

            if response.status_code != 200:
                raise ValueError("Baseline request failed")

            data = response.json()

            if not data.get("success"):
                raise ValueError("Baseline assessment failed")

            if data.get("assessment_mode") != "baseline":
                raise ValueError("Unexpected assessment mode")

            scan_id = data["scan_id"]

            saved = session.get(
                API_URL + f"/scans/{scan_id}/results",
                timeout=30,
                allow_redirects=False
            )

            if saved.status_code != 200:
                raise ValueError("Unable to load saved results")

            records = saved.json()

            if not records.get("success"):
                raise ValueError("Invalid results response")

            report = {
                "application": "AuthZ Hunter",
                "assessment_mode": "baseline",
                "scan_id": scan_id,
                "target": "http://127.0.0.1:8888",
                "summary": data["summary"],
                "results": records["results"],
                "limitations": [
                    "Authorized baseline checks only.",
                    "Cross-account authorization is not assessed.",
                    "Baseline success does not prove API security."
                ]
            }

            output.parent.mkdir(
                parents=True,
                exist_ok=True
            )

            output.write_text(
                json.dumps(report, indent=2),
                encoding="utf-8"
            )

            typer.echo(
                json.dumps(data["summary"], indent=2)
            )

            typer.echo(f"Scan ID: {scan_id}")
            typer.echo(f"Report saved: {output}")
            typer.echo("Mode: Authorized baseline only")

            if (
                data["summary"]["failed_baselines"] > 0
                or data["summary"]["total"] == 0
            ):
                raise typer.Exit(2)

    except (
        requests.RequestException,
        ValueError,
        KeyError,
        OSError
    ) as error:

        typer.echo(
            f"Baseline execution failed: {type(error).__name__}",
            err=True
        )

        raise typer.Exit(2)




@app.command("simulate")
def simulate():
    """Run offline authorization verdict diagnostics."""

    import json

    from authz_hunter.engine.crapi_simulation import (
        run_simulation
    )

    results = run_simulation()

    typer.echo(json.dumps({
        "assessment_mode": "simulation",
        "live_findings": False,
        "total": len(results),
        "results": results
    }, indent=2))


if __name__ == "__main__":
    app()
