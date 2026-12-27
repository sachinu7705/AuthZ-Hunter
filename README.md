# AuthZ Hunter

Automated API Authorization Security Tester

Version: 0.1.0

## Overview

AuthZ Hunter is a local API security assessment platform
built using Python, Flask, React and SQLite.

## Features

- OpenAPI specification import
- API endpoint discovery
- Multiple authentication identities
- Broken Object Level Authorization testing
- Broken Function Level Authorization testing
- Mass assignment testing
- Unauthenticated access testing
- Response comparison and evidence collection
- Findings and scan history
- PDF, CSV and JSON report exports
- Command-line interface
- OWASP crAPI authentication and resource discovery
- crAPI authenticated baseline assessment
- Identity and resource ownership controls
- Sensitive evidence redaction
- Simulation storage protection
- Manual source-code security assessment

Automated authorization tests currently run against the
included sample API. crAPI authenticated baseline assessment is supported.
Full automated crAPI authorization verification is pending.

## Requirements

- Python 3.10 or later
- Node.js 24 and npm (tested configuration)
- Docker for OWASP crAPI

## Installation

    python3 -m venv venv
    source venv/bin/activate
    python -m pip install -e ".[dev]"

    cd frontend
    npm ci
    cd ..

## Running the application

Terminal 1 - Backend:

    source venv/bin/activate
    python -m backend.app

Terminal 2 - Frontend:

    cd frontend
    npm run dev

Terminal 3 - Sample API:

    source venv/bin/activate
    python -m sample_api.app

Open http://localhost:5173

## CLI

    authz-hunter --help
    authz-hunter health
    authz-hunter scan --output reports/scan.json --fail-on high

### Exit codes

- 0: No findings meeting the severity threshold
- 1: Findings meeting the severity threshold
- 2: Execution or configuration error

## OWASP crAPI Baseline Assessment

Start the authorized local crAPI laboratory on port 8888.

Import the included specification:

    curl -X POST http://127.0.0.1:5000/api/import \
      -F "file=@examples/crapi-openapi.json" \
      -F "base_url=http://127.0.0.1:8888"

Configure two distinct laboratory identities using
the Identities page.

Run the baseline assessment using the configured identity IDs:

    authz-hunter baseline --owner-id 5 --candidate-id 6 --output reports/crapi-baseline.json

Identity IDs are installation-specific. Replace the example
IDs with the IDs configured in your installation.

Baseline assessment verifies authorized access only.
It does not establish cross-account authorization security.

## Manual Security Assessment

See docs/CRAPI-ASSESSMENT.md for eight documented
source-code security observations and remediation guidance.

Static observations are separate from runtime findings.

## Testing

    python -m pytest tests/ -v

## Building

    python -m build

## Security Scope

Only authorized local laboratory environments are supported.

- Sample API: http://127.0.0.1:8000
- OWASP crAPI: http://127.0.0.1:8888
- External targets are blocked by the assessment HTTP client.
- Redirects are disabled.
- Assessment requests are rate limited.
- Credential fields are redacted from assessment evidence.

## Troubleshooting

Check that the backend, frontend and selected target
are running on their configured ports.

    curl http://127.0.0.1:5000/api/health
    curl http://127.0.0.1:8000/api/health
    python -m pip check

## Uninstallation

Stop the running application processes.

    python -m pip uninstall authz-hunter

Remove the project directory only after backing up
required reports and local data.

## Author

Sachin
B.Tech Electronics and Computer Engineering
Guru Nanak Dev University, Amritsar

## Configurable Local Storage

Optional environment variables:

    export AUTHZ_HUNTER_DATA_DIR="$HOME/.authz-hunter/data"
    export AUTHZ_HUNTER_VAULT_DIR="$HOME/.authz-hunter/vault"

Configure these before starting the backend.

Use consistent storage paths across restarts.
Changing these paths does not migrate existing data.

## Installation Verification

See docs/INSTALLATION-VERIFICATION.md for the
independent installation test results.

## Offline Authorization Diagnostics

    authz-hunter simulate

Runs six synthetic authorization scenarios without
network requests or database modifications.

Simulation results are not live vulnerability findings.

Export diagnostic results:

    authz-hunter simulate > reports/authorization-simulation.json
