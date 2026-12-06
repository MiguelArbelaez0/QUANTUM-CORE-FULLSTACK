import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Never load the developer database URL during tests.
os.environ.setdefault(
    "DATABASE_URL", "mysql://invalid:invalid@127.0.0.1:1/quantum_core_test"
)
