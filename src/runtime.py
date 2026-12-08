"""Process-level storage boundary for independently deployed applications."""
import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]

def runtime_root() -> Path:
    """Resolve before importing repositories; never switch domains in-process."""
    return Path(os.environ.get("CDSS_RUNTIME_ROOT", str(PROJECT_ROOT))).expanduser().resolve()
