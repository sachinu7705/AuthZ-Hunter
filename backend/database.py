import sqlite3
from contextlib import contextmanager
from backend.config import DATABASE_PATH


@contextmanager
def get_db():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")

    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db():
    with get_db() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS api_specs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                version TEXT,
                base_url TEXT NOT NULL,
                specification TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS endpoints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                spec_id INTEGER NOT NULL,
                method TEXT NOT NULL,
                path TEXT NOT NULL,
                parameters TEXT DEFAULT '[]',
                request_body TEXT,
                security TEXT,
                FOREIGN KEY (spec_id)
                    REFERENCES api_specs(id)
                    ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS identities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                role TEXT NOT NULL,
                auth_type TEXT NOT NULL,
                credential_ref TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                target TEXT NOT NULL,
                status TEXT DEFAULT 'pending',
                started_at TEXT DEFAULT CURRENT_TIMESTAMP,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS test_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scan_id INTEGER NOT NULL,
                endpoint_id INTEGER NOT NULL,
                identity_id INTEGER,
                test_type TEXT NOT NULL,
                verdict TEXT NOT NULL CHECK (
                    verdict IN (
                        'passed', 'vulnerable',
                        'review', 'skipped', 'error'
                    )
                ),
                status_code INTEGER,
                duration_ms REAL,
                request_data TEXT,
                response_data TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (scan_id) REFERENCES scans(id),
                FOREIGN KEY (endpoint_id) REFERENCES endpoints(id),
                FOREIGN KEY (identity_id) REFERENCES identities(id)
            );

            CREATE TABLE IF NOT EXISTS findings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                scan_id INTEGER NOT NULL,
                result_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL CHECK (
                    severity IN (
                        'critical', 'high', 'medium', 'low', 'info'
                    )
                ),
                description TEXT,
                remediation TEXT,
                verified INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (scan_id) REFERENCES scans(id),
                FOREIGN KEY (result_id) REFERENCES test_results(id)
            );

            CREATE INDEX IF NOT EXISTS idx_results_scan
                ON test_results(scan_id);

            CREATE INDEX IF NOT EXISTS idx_findings_severity
                ON findings(severity);
        """)

    print("[+] SQLite database initialized")


if __name__ == "__main__":
    init_db()
