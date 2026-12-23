import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"


def db_path() -> Path:
    """The SQLite file: ACCOUNTABLE_DB if set (relative paths are from the repo root), else data/accountable.db."""
    raw = os.environ.get("ACCOUNTABLE_DB", "data/accountable.db")
    path = Path(raw)
    if not path.is_absolute():
        path = REPO_ROOT / path
    return path
