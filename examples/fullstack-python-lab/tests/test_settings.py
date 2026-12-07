from pathlib import Path

import pytest

from task_service.settings import load_settings


VALID = {"DEMO_TOKEN_ALICE": "local-alice-teaching-token", "DEMO_TOKEN_BOB": "local-bob-teaching-token"}


def test_configuration_requires_both_tokens():
    with pytest.raises(ValueError, match="DEMO_TOKEN"):
        load_settings({})
    with pytest.raises(ValueError, match="DEMO_TOKEN"):
        load_settings({"DEMO_TOKEN_ALICE": "alice"})


def test_configuration_rejects_ambiguous_or_malformed_tokens():
    for tokens in [
        {"DEMO_TOKEN_ALICE": "same", "DEMO_TOKEN_BOB": "same"},
        {**VALID, "DEMO_TOKEN_ALICE": " "},
        {**VALID, "DEMO_TOKEN_ALICE": "has space"},
    ]:
        with pytest.raises(ValueError):
            load_settings(tokens)


def test_configuration_uses_loopback_port_and_project_local_file():
    settings = load_settings(VALID)
    assert settings.port == 3202
    assert settings.database_path.is_absolute()
    assert settings.database_path.parent.name == ".data"
    assert settings.tokens == {"local-alice-teaching-token": "alice", "local-bob-teaching-token": "bob"}


@pytest.mark.parametrize("port", ["0", "65536", "not-a-port", ""])
def test_configuration_rejects_invalid_port(port):
    with pytest.raises(ValueError, match="PORT"):
        load_settings({**VALID, "PORT": port})


def test_configuration_allows_explicit_database_file(tmp_path):
    database_path = tmp_path / "isolated.sqlite3"
    settings = load_settings({**VALID, "DATABASE_PATH": str(database_path), "PORT": "13202"})
    assert settings.database_path == database_path
    assert settings.port == 13202


def test_configuration_rejects_connection_local_memory_database():
    with pytest.raises(ValueError, match="DATABASE_PATH"):
        load_settings({**VALID, "DATABASE_PATH": ":memory:"})
