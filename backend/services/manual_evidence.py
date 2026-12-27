import sqlite3
from backend.database import get_db


def initialize_manual_evidence():
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS manual_evidence (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                finding_id TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                severity TEXT NOT NULL,
                description TEXT NOT NULL,
                remediation TEXT NOT NULL,
                source TEXT NOT NULL,
                verification_status TEXT DEFAULT 'pending_review',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)


def get_manual_evidence():
    initialize_manual_evidence()

    with get_db() as db:
        rows = db.execute("""
            SELECT * FROM manual_evidence
            ORDER BY id DESC
        """).fetchall()

    return [dict(row) for row in rows]


def save_manual_evidence(data):
    initialize_manual_evidence()

    fields = (
        "finding_id",
        "title",
        "category",
        "severity",
        "description",
        "remediation",
        "source"
    )

    if not isinstance(data, dict):
        raise ValueError("Invalid observation")

    if set(data) != set(fields):
        raise ValueError("Unsupported or missing fields")

    for field in fields:
        value = data[field]

        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"Invalid field: {field}")

        if len(value) > 1500:
            raise ValueError(f"Field too long: {field}")

    if data["severity"] not in (
        "critical", "high", "medium", "low", "info"
    ):
        raise ValueError("Invalid severity")

    if data["source"] not in (
        "manual_user_reported",
        "static_source_review",
        "historical_record"
    ):
        raise ValueError("Invalid source")

    try:
        with get_db() as db:
            cursor = db.execute("""
                INSERT INTO manual_evidence (
                    finding_id,
                    title,
                    category,
                    severity,
                    description,
                    remediation,
                    source
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, tuple(data[field].strip() for field in fields))

            return cursor.lastrowid

    except sqlite3.IntegrityError:
        raise ValueError("Finding ID already exists")
