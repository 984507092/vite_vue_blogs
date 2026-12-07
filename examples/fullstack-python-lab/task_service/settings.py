import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    database_path: Path
    tokens: dict[str, str]
    port: int


def load_settings(environ: Mapping[str, str] | None = None) -> Settings:
    values = os.environ if environ is None else environ
    alice = values.get("DEMO_TOKEN_ALICE", "")
    bob = values.get("DEMO_TOKEN_BOB", "")
    if any(not token or not token.isascii() or any(character.isspace() for character in token) for token in (alice, bob)):
        raise ValueError("DEMO_TOKEN_ALICE and DEMO_TOKEN_BOB must be nonempty ASCII tokens without whitespace")
    if alice == bob:
        raise ValueError("DEMO_TOKEN_ALICE and DEMO_TOKEN_BOB must be different")
    try:
        port = int(values.get("PORT", "3202"))
    except ValueError as error:
        raise ValueError("PORT must be an integer between 1 and 65535") from error
    if not 1 <= port <= 65535:
        raise ValueError("PORT must be an integer between 1 and 65535")
    database_value = values.get("DATABASE_PATH", ".data/tasks.sqlite3")
    if not database_value.strip() or database_value == ":memory:":
        raise ValueError("DATABASE_PATH must identify a dedicated persistent teaching file")
    database_path = Path(database_value).expanduser()
    if not database_path.is_absolute():
        database_path = Path(__file__).resolve().parents[1] / database_path
    return Settings(database_path.resolve(), {alice: "alice", bob: "bob"}, port)
