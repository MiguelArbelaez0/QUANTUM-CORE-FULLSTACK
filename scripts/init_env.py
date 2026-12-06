"""Create local Compose credentials without overwriting an existing environment."""
import os
from pathlib import Path
import secrets

path = Path(__file__).resolve().parents[1] / ".env"
try:
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
except FileExistsError:
    raise SystemExit("Ya existe .env. Se ha conservado sin cambios.")
with os.fdopen(fd, "w", encoding="ascii", newline="\n") as stream:
    for key in ("QUANTUM_DB_PASSWORD", "QUANTUM_ROOT_PASSWORD"):
        stream.write(f"{key}={secrets.token_hex(32)}\n")
print("Se creó .env con dos claves independientes.")
