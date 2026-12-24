"""Data commands: `python -m app.cli seed` resets to the sample data, `python -m app.cli empty` deletes every record."""

import sys

from app.config import db_path
from app.db import make_engine, migrate
from app.seed import empty_all, seed


def main(argv: list[str]) -> int:
    if len(argv) != 1 or argv[0] not in ("seed", "empty"):
        print("Usage: python -m app.cli seed|empty")
        return 2
    path = db_path()
    engine = make_engine(path)
    migrate(engine)
    with engine.begin() as connection:
        if argv[0] == "seed":
            seed(connection)
        else:
            empty_all(connection)
    engine.dispose()
    if argv[0] == "seed":
        print(f"Reset {path} to the sample data.")
    else:
        print(f"Emptied {path}. Accountable now has no records.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
