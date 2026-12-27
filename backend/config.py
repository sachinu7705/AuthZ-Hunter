import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(
    os.environ.get(
        "AUTHZ_HUNTER_DATA_DIR",
        str(BASE_DIR / "data")
    )
).expanduser().resolve()

DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_PATH = DATA_DIR / "authz_hunter.db"

HOST = "127.0.0.1"
PORT = 5000

APP_NAME = "AuthZ Hunter"
APP_VERSION = "0.1.0"

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

REQUEST_TIMEOUT = 10
RATE_LIMIT = 5
LOCAL_TARGETS_ONLY = True
