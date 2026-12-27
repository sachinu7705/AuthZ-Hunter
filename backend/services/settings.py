from backend.database import get_db

DEFAULT_SETTINGS = {
    "request_timeout": 10,
    "rate_limit": 5,
    "similarity_threshold": 90
}

SECURITY_SETTINGS = {
    "local_targets_only": True,
    "redact_credentials": True,
    "verify_tls": True,
    "block_redirects": True,
    "allowed_targets": [
        "http://127.0.0.1:8000",
        "http://127.0.0.1:8888"
    ]
}


def init_settings():

    with get_db() as db:

        db.execute("""
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value INTEGER NOT NULL
            )
        """)

        for key, value in DEFAULT_SETTINGS.items():

            db.execute("""
                INSERT OR IGNORE INTO settings
                (key, value)
                VALUES (?, ?)
            """, (key, value))


def get_settings():

    init_settings()

    with get_db() as db:

        rows = db.execute("""
            SELECT key, value FROM settings
        """).fetchall()

    settings = DEFAULT_SETTINGS.copy()

    for row in rows:

        if row["key"] in DEFAULT_SETTINGS:

            settings[row["key"]] = row["value"]

    return {
        **settings,
        **SECURITY_SETTINGS
    }


def save_settings(data):

    if not isinstance(data, dict):
        raise ValueError("Invalid settings")

    limits = {
        "request_timeout": (1, 10),
        "rate_limit": (1, 5),
        "similarity_threshold": (50, 100)
    }

    validated = {}

    for key, (minimum, maximum) in limits.items():

        value = data.get(key)

        if (
            type(value) is not int
            or not minimum <= value <= maximum
        ):

            raise ValueError(
                f"{key} must be between "
                f"{minimum} and {maximum}"
            )

        validated[key] = value

    init_settings()

    with get_db() as db:

        for key, value in validated.items():

            db.execute("""
                UPDATE settings
                SET value = ?
                WHERE key = ?
            """, (value, key))

    return get_settings()


def reset_settings():

    return save_settings(DEFAULT_SETTINGS)
