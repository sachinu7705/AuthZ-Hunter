# AuthZ Hunter - OWASP crAPI Assessment

Version: 0.1.0
Prepared by: Sachin
Last updated: 21 December 2026

## Executive Summary

AuthZ Hunter was evaluated against a locally hosted
OWASP crAPI environment.

Two separate authenticated accounts were validated.
Four authorized resource baseline checks succeeded.

## Assessment Scope

- Local OWASP crAPI environment
- API endpoint discovery
- Authentication validation
- Order and vehicle resource validation
- Evidence privacy and redaction

## Verified Results

| Metric | Result |
|---|---|
| Imported API endpoints | 44 |
| Authenticated accounts | 2 |
| Authorized baseline checks | 4 |
| Successful baselines | 4 |
| Failed baselines | 0 |
| AuthZ Hunter tests passed across test runs | 153 |
| Upstream vehicle service tests passed | 16 |
| Manual security observations | 8 |
| Confirmed live crAPI vulnerabilities | 0 |
| Privacy tests passed | 24 |

## Technical Observations

The live order response uses the singular "order"
field, while the OpenAPI specification documents
the plural "orders" field.

AuthZ Hunter supports both response formats.

## Security Recommendations

- Enforce server-side resource ownership checks.
- Apply authorization checks to every protected endpoint.
- Minimize sensitive information in API responses.
- Redact credentials and payment information from logs.
- Maintain automated authorization regression tests.

## Assessment Limitations

The live crAPI assessment currently validates
authorized owner access only.

Cross-account authorization testing remains incomplete.
No live crAPI vulnerabilities have been confirmed.
Successful baseline checks do not establish that
an endpoint is secure.

## Supporting Evidence

| Evidence | File |
|---|---|
| Latest baseline results | reports/crapi-baseline-latest.json |
| Baseline assessment PDF | reports/crapi-scan-27.pdf |
| Baseline assessment JSON | reports/crapi-scan-27.json |
| Baseline assessment CSV | reports/crapi-scan-27.csv |
| Sample API verification | reports/final-sample-scan.json |
| Upstream vehicle tests | reports/crapi-vehicle-tests/index.html |
| Offline simulation | reports/authorization-simulation.json |


## Manual Source-Code Security Assessment

### CRAPI-001: Missing Object-Level Authorization

Severity: High (provisional)
Category: OWASP API1:2023 - BOLA
Evidence type: Static source-code review
Runtime verification: Pending

Affected component:
VehicleController.java
VehicleServiceImpl.java

Observation:
The reviewed vehicle location service does not visibly
enforce requester-to-owner authorization.

Potential impact:
Unauthorized disclosure of protected vehicle and
owner information.

Remediation:
Enforce authenticated resource ownership checks
before returning protected vehicle information.
Add negative authorization regression tests.

### CRAPI-002: Improper TLS Certificate Validation

Severity: Medium (provisional)
Category: Security Misconfiguration / CWE-295
Evidence type: Static source-code review

Affected component:
VehicleOwnershipServiceImpl.java

Observation:
The HTTP client disables normal certificate trust
and hostname verification.

Potential impact:
Reduced protection against server impersonation
and interception of service communications.

Remediation:
Use trusted certificates, enforce hostname
verification and remove permissive TLS settings.

### Additional Ownership Observation

The vehicle inventory service filters resources by
the authenticated account and removes owner objects
before serialization. This explains null owner
fields in inventory responses.

### Verification Limitations

Static findings are separate from automated runtime
findings. No cross-account runtime vulnerability
confirmation is claimed.

### CRAPI-003: Missing Authentication

Severity: High (provisional)
Category: OWASP API2:2023 - Broken Authentication
Evidence: Static source and existing test review

Component: OrderControlView.get

Observation:
The order retrieval method lacks explicit
authentication enforcement. An existing test
expects unauthenticated retrieval to succeed.

Remediation:
Require authentication consistently on protected
order retrieval operations.

### CRAPI-004: Missing Order Ownership Validation

Severity: High (provisional)
Category: OWASP API1:2023 - BOLA
Evidence: Static source-code review

Component: OrderControlView.get

Observation:
The order retrieval method lacks a visible
requester-to-owner authorization check.

Remediation:
Restrict order retrieval to authorized owners
and explicitly permitted roles.

### CRAPI-005: Disabled Payment Gateway TLS Verification

Severity: Medium (provisional)
Category: CWE-295
Evidence: Static source-code review

Observation:
The payment gateway HTTP client disables
certificate verification.

Remediation:
Enable certificate and hostname verification
using a trusted certificate authority.

### CRAPI-006: Sensitive Information Logging

Severity: Medium (provisional)
Category: CWE-532
Evidence: Static source-code review

Observation:
Payment responses are written to debug logs
without visible sensitive-field redaction.

Remediation:
Remove sensitive response logging and implement
structured, redacted security logs.

### CRAPI-007: Insufficient Order Quantity Validation

Severity: Medium (provisional)
Category: CWE-20
Evidence: Static source-code review

Observation:
Order quantity lacks explicit positive-value
validation. Balance checks do not account for
the complete order cost.

Remediation:
Validate quantity ranges and calculate the
complete order cost before updating balances.

### CRAPI-008: SQL Injection Test Observation

Severity: High (provisional)
Category: CWE-89
Evidence: Existing source test review

Observation:
An existing test documents SQL injection
behavior in coupon processing.

Remediation:
Use parameterized database queries and add
negative injection regression tests.

Status:
Underlying implementation and runtime behavior
require further verification.

## Manual Assessment Summary

Eight security observations were documented
through source-code and existing test review.

These observations are separate from automated
runtime findings. Severity ratings are provisional.

No live cross-account vulnerability confirmation
is claimed.


## Sample API Validation

All four supported vulnerability detection modules were
validated against the controlled sample API.

| Module | Vulnerable case detected | Secure control passed |
|---|---:|---:|
| BOLA | 1 | 1 |
| BFLA | 1 | 1 |
| Mass Assignment | 1 | 1 |
| Missing Authentication | 1 | 1 |
| Total | 4 | 4 |

Total authorization tests: 8.
Errors: 0.
Inconclusive results: 0.

The CLI returned exit code 1 when high-severity findings
were detected, as expected.

## Engineering Verification

- Python package installation verified independently.
- Frontend production build successful.
- SQLite scan persistence operational.
- PDF, JSON and CSV exports operational.
- Unified scanner target routing implemented.
- Baseline classification protection implemented.
- Offline authorization decision pipeline tested.
- Local target restrictions enabled.

## Manual Findings Distribution

| Severity | Provisional observations |
|---|---:|
| High | 4 |
| Medium | 4 |
| Total | 8 |

These observations may overlap and must not be counted
as eight independently confirmed runtime vulnerabilities.

## Final Assessment Status

The sample API authorization scanner is operational.

OWASP crAPI authentication, resource discovery and
authorized baseline assessment are operational.

Live cross-account authorization verification remains
incomplete. Full crAPI authorization mode is disabled.

Synthetic results are not stored as live findings.

The project must not be described as having completed
all crAPI authorization assessment requirements.

## Manual Vehicle Authorization Assessment

- Finding ID: CRAPI-001
- Category: Broken Object Level Authorization
- Severity: High
- Testing tool: Burp Suite
- Authenticated account: 8
- Resource owner account: 9
- Distinct accounts: Verified
- Resource ownership: Verified
- Reported HTTP response: 200 OK
- Reported authorization enforcement: Failed
- Assessment status: User-reported manual verification
- Independent evidence review: Pending
- Automated detection: Not implemented

Evidence: reports/manual-verification/vehicle-bola.json

Remediation: Enforce server-side resource ownership
validation before returning protected vehicle information.
