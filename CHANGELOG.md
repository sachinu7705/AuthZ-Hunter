# Changelog

## [Unreleased] - Planned 0.1.1

### Fixed

- Return a normal unavailable state when remediation evidence is missing;
  support the detailed defensive report and the automated runtime report.
- Identify invalid or unreadable verification reports without inventing
  successful results.
- Render unavailable verification counts as N/A and show the report source.
- Version browser-hidden scan preferences, associate them with the scan ID,
  start time and target, and reconcile them with the current history.
- Restrict Restore hidden scans to matching current records.
- Request current findings and manual observations on refresh, distinguish
  loading and error states, and avoid retaining stale visible records on
  failed requests.

### Added

- Manual-observation Refresh action.
- Route-change scroll-to-top component integrated with the existing router.
- Fresh-installation documentation and troubleshooting for local data,
  verification reports and browser history preferences.

### Verification

- Fresh clone on the existing Kali Linux laptop, 28 December 2026.
- All 158 Python regression tests passed in 0.54 seconds after the
  remediation backend change.
- Frontend lint and production build passed after the Scan History fix
  (790 ms; non-blocking JavaScript bundle-size warning).
- Local API returned five scans and zero manual observations after use
  of the fresh installation.
- Isolated checks covered report handling, history identities, and frontend
  formatting and request helpers.

### Remaining checks

- Final combined frontend lint, build and browser verification, including
  automatic scrolling and the latest evidence-panel changes.
- Confirm the origin of historical findings if they continue to appear
  after refreshing against the current backend.
- Full separate clean-machine installation, hosted CI execution and
  independent live authorization verification remain unverified.
- Package version and release tag not yet updated; no patch release published.


## [0.1.0] - Development Preview

### Added

- Flask REST API and SQLite database
- React security assessment dashboard
- OpenAPI specification parser
- Encrypted identity credential storage
- Sample API authorization assessment engine
- BOLA, BFLA, mass assignment and authentication tests
- OWASP crAPI identity verification
- crAPI resource discovery and preflight validation
- Evidence comparison and verdict validation
- Findings and scan history
- PDF, CSV and JSON report generation
- CLI with severity-based exit codes
- Python wheel packaging
- CI workflow
- 158 offline regression tests passed on 22 December 2026.
- Authenticated crAPI baseline assessment
- Baseline CLI command
- Baseline-specific report generation
- Sensitive payment evidence redaction
- Simulation storage protection
- Eight manual source-code security observations

### Verified

- Independent Python package installation
- Independent database and credential storage
- Seven backend API endpoints
- Fresh frontend dependency installation
- Successful frontend production build

### Updated - 21 December 2026

- Separated crAPI baseline execution naming.
- Added strict authorization verdict validation.
- Strengthened recursive evidence validation.
- Protected baseline result classification.
- Integrated unified scanner assessment modes.
- Fixed frontend and backend target parameter mismatch.
- Added scanner routing regression tests.
- Added synthetic authorization pipeline tests.
- Updated crAPI assessment documentation.
- Added vehicle authorization source-review evidence.
- Verified all 153 automated tests in 0.48 seconds.
- Verified 16 upstream vehicle service tests.

### Known Limitations

- Full automated crAPI authorization verification is pending.
- Explicit vehicle ownership requires confirmation.
- Application installation was measured at 21 seconds
  using existing prerequisites and cached dependencies.
- Full clean-machine installation remains unverified.
- Hosted CI execution has not been verified.
