# AuthZ Hunter

Automated API Authorization Security Tester

Current release: 0.1.0  
Planned patch release: 0.1.1 (unreleased)

## Overview

AuthZ Hunter is a local API security assessment platform
built using Python, Flask, React and SQLite.

<img width="1339" height="595" alt="1" src="https://github.com/user-attachments/assets/02f7227f-9659-496c-98cd-d584e50d5c6e" />


## Project Resource

[View the project file on Google Drive](https://drive.google.com/file/d/1S10qdTabOtklN9E2jxQHtoy7Cmt9XrXV/view?usp=sharing)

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

## Set up on a new laptop

These commands are for Linux (Debian, Ubuntu or Kali).

### 1. Requirements

| Tool | Version | Needed for |
| --- | --- | --- |
| Git | any recent | downloading the project |
| Python | 3.10 or later | backend, CLI, sample API |
| Node.js and npm | 24 (tested configuration) | frontend |
| Docker with Compose | any recent | OWASP crAPI only (optional) |

```bash
sudo apt update
sudo apt install -y git python3 python3-venv python3-pip curl
```

Install Node.js 24 from https://nodejs.org/en/download, then check the versions:

```bash
python3 --version
node --version
npm --version
```

### 2. Download

```bash
git clone https://github.com/sachinu7705/AuthZ-Hunter.git
cd AuthZ-Hunter
```

If the repository is private, sign in to GitHub first (for example with `gh auth login`).

### 3. Install

```bash
python3 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install -e . --no-deps

cd frontend
npm ci
cd ..
```

Python package versions are pinned in `requirements.txt`; frontend versions in `frontend/package-lock.json`.

### 4. Check the installation

```bash
python -m pytest tests/ -v
authz-hunter --help

cd frontend
npm run lint
npm run build
cd ..
```

### Data on a new laptop

A fresh clone contains source code and bundled examples, not the previous
installation's SQLite database, private identity credentials, generated
assessment reports or vault keys. With a new local data directory, the
application starts without prior scans, findings or manual observations.
Reusing a configured external data directory or an existing browser profile
is not equivalent to starting with a clean environment.

- Use the application's configured local storage paths consistently.
- Keep private databases, credentials, logs and generated reports out of Git.
- Previously running laboratory containers and their logs are independent of
  the application clone and may contain historical activity.
- The updated Scan History view ignores legacy ID-only hidden-record
  preferences, so earlier browser settings do not hide newly created scans.

To update later, back up any required private data, review local source changes,
run `git pull`, and repeat step 3. Do not overwrite existing databases or vaults
when copying source files between installations.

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

The navigation scroll-to-top component is intended to reset window scrolling
when switching pages. This behaviour still requires final browser verification.

### Scan History

The Delete action hides selected rows from the browser's history view; it does
not delete the underlying database records, findings or evidence. Restore hidden
scans lists only matching records present in the current history response.
Hidden preferences are tied to the scan ID, start time and target rather than
the numeric ID alone. Legacy preferences are deliberately reset on upgrade.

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

Static observations are separate from runtime findings. The documentation's
historical observations are not automatically inserted into a fresh database.
New manual observations remain provisional until independently reviewed.

## Defensive Remediation Verification

The remediation panel reads local verification reports. It supports the
existing detailed report and the automated runtime report:

| Report | Local file |
| --- | --- |
| Detailed defensive evidence | `reports/defensive-verification/audit-summary.json` |
| Recorded runtime checks | `reports/automated-runtime-verification.json` |

The detailed report is preferred when available and readable. The automated
runtime report is generated by the existing defensive runtime-verification
script, which inspects the designated local container and its logs.

A fresh installation without a report shows an unavailable state, not a
successful verification. Missing or unrecorded metrics display N/A, rather
than zero or invented counts. The automated report contains recorded container
and log checks; it does not supply individual baseline or runtime-control
counts. The report source and capture date should be reviewed before
interpreting the results.

Historical log counts are not proof of a new assessment or independent
verification of authorization enforcement. Generated reports are private local
artifacts and should not be committed.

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

### Common fresh-installation issues

| Symptom | What to check |
| --- | --- |
| APT signature verification fails for a third-party repository | Repair the repository using its vendor's supported signing-key instructions, or temporarily disable only that repository if it is not required. Do not bypass signature verification. |
| Authentication response does not contain the expected token | Confirm ordinary sign-in works in the local lab and check the configured response field against the documented login schema. Do not share credentials or tokens in troubleshooting logs. |
| Remediation evidence is unavailable | No local report may have been generated yet. Check the report's existence and capture date. |
| Remediation metrics show N/A | The selected report does not record those values. This is not a failed test or a passing test. |
| Old scan IDs appear in the Restore dialog | Update the history component to the new storage format and refresh the page. Keep the actual database intact. |
| Findings or observations appear inconsistent with the current installation | Verify the active backend directory and configured storage, refresh the correct browser tab and compare the current API response with the UI. |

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

See docs/INSTALLATION-VERIFICATION.md for the earlier independent
installation test results.

A fresh clone was additionally checked on 28 December 2026 on the same Kali
Linux laptop, using existing system prerequisites and running lab containers:

- Python 3.14.10, Node.js 24.22.2 and npm 12.2.0 were confirmed.
- All 158 Python regression tests passed in 0.54 seconds after the
  remediation backend change.
- Frontend lint and production build passed after the Scan History fix.
  The build completed in 790 ms with a non-blocking bundle-size warning.
- The local API reported five current scans and zero manual observations
  after use of the fresh installation.

The later frontend remediation, findings, manual-observation and navigation
changes require a final combined build and browser check. Hosted CI,
a separate clean machine and independent live authorization verification
remain unverified. The planned patch release has not been published.

## Offline Authorization Diagnostics

    authz-hunter simulate

Runs six synthetic authorization scenarios without
network requests or database modifications.

Simulation results are not live vulnerability findings.

Export diagnostic results:

    authz-hunter simulate > reports/authorization-simulation.json
