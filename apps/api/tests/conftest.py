from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import Database
from app.main import create_app


@pytest.fixture
def database(tmp_path) -> Iterator[Database]:
    database_url = f"sqlite:///{(tmp_path / 'test-pixelpilot.db').as_posix()}"
    test_database = Database(database_url)
    yield test_database
    test_database.dispose()


@pytest.fixture
def client(database: Database) -> Iterator[TestClient]:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database.database_url,
        cors_origins=[],
        log_level="CRITICAL",
    )
    app = create_app(settings=settings, database=database)
    with TestClient(app) as test_client:
        yield test_client


def valid_project_payload(**updates: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "name": "Northstar Finance",
        "description": "A prototype for a finance dashboard.",
        "website_url": "https://example.test",
        "screenshots": [],
        "target_devices": ["desktop", "mobile"],
        "theme_preference": "both",
        "design_fidelity": "inspired-reference",
    }
    payload.update(updates)
    return payload
