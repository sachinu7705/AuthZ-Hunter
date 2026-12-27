import os
import json

from pathlib import Path
from cryptography.fernet import Fernet


VAULT_DIR = Path(
    os.environ.get(
        "AUTHZ_HUNTER_VAULT_DIR",
        str(Path.home() / ".authz-hunter")
    )
).expanduser().resolve()
KEY_FILE = VAULT_DIR / "vault.key"


def get_cipher():

    VAULT_DIR.mkdir(mode=0o700, exist_ok=True)

    if not KEY_FILE.exists():

        try:
            fd = os.open(
                KEY_FILE,
                os.O_WRONLY | os.O_CREAT | os.O_EXCL,
                0o600
            )

            with os.fdopen(fd, "wb") as file:
                file.write(Fernet.generate_key())

        except FileExistsError:
            pass

    return Fernet(KEY_FILE.read_bytes())


def encrypt_credentials(credentials):

    data = json.dumps(credentials).encode("utf-8")

    encrypted = get_cipher().encrypt(data)

    return encrypted.decode("utf-8")


def decrypt_credentials(encrypted):

    data = get_cipher().decrypt(
        encrypted.encode("utf-8")
    )

    return json.loads(data.decode("utf-8"))
