# Clean Installation Verification

Application: AuthZ Hunter
Version: 0.1.0

## Tested Environment

- Kali Linux
- Python 3.14.10
- Node.js 24.22.2
- npm 12.2.0

## Verification Results

- Fresh Python virtual environment: PASS
- Python package installation: PASS
- Dependency validation: PASS
- CLI availability: PASS
- Independent database initialization: PASS
- Independent credential encryption: PASS
- Credential decryption: PASS
- Seven backend API endpoints: PASS
- Fresh frontend dependency installation: PASS
- Frontend production build: PASS
- Previous automated regression tests: 112 passed

## Limitations

Installation duration was not measured.
Full live crAPI authorization verification remains pending.
Hosted CI execution has not been verified.

## Timed Installation - 21 December 2026

- Independent temporary environment: PASS
- Python package installation: PASS
- Python dependency verification: PASS
- CLI installation: PASS
- Frontend clean dependency installation: PASS
- Frontend production build: PASS
- Frontend packages installed: 293
- npm audit reported vulnerabilities: 0
- Vite modules transformed: 2303
- Frontend build duration: 504 milliseconds
- Total application installation time: 21 seconds
- Maximum permitted duration: 900 seconds
- Application installation timing: PASS

The test used existing system prerequisites and cached
dependencies where available. Docker and OWASP crAPI
installation were not included in the measurement.
