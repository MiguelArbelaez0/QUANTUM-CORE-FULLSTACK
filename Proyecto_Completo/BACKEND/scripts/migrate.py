"""Deploy additive initial migration only to the designated isolated database."""

import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse

from dotenv import load_dotenv

backend = Path(__file__).resolve().parents[1]
load_dotenv(backend / ".env")

url = urlparse(os.environ.get("DATABASE_URL", ""))
allowed = (
    url.scheme == "mysql"
    and url.path == "/quantum_core_test"
    and (
        (url.hostname in ("127.0.0.1", "localhost") and url.port == 3318)
        or (url.hostname == "mysql" and url.port == 3306)
    )
)
if not allowed:
    raise SystemExit(
        "Refusing migration: use isolated quantum_core_test on loopback:3318 or mysql:3306"
    )
raise SystemExit(
    subprocess.run(
        [
            sys.executable,
            "-m",
            "prisma",
            "migrate",
            "deploy",
            "--schema",
            "schema.prisma",
        ],
        cwd=backend,
    ).returncode
)
