"""API tests for the Figma plugin payload endpoint (real generation path)."""

import time
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import Database
from app.main import create_app
from tests.conftest import valid_project_payload


@pytest.fixture
def client(database: Database) -> Iterator[TestClient]:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database.database_url,
        cors_origins=[],
        log_level="CRITICAL",
        figma_api_token="figd_test_token",
    )
    app = create_app(settings=settings, database=database)
    with TestClient(app) as test_client:
        yield test_client
    del app


def _create_project(client: TestClient) -> str:
    response = client.post(
        "/api/v1/projects", json=valid_project_payload()
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _run_fixture_pipeline(client: TestClient, project_id: str) -> None:
    response = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "fixture"},
    )
    assert response.status_code == 202, response.text
    run_id = response.json()["id"]
    deadline = time.monotonic() + 180
    while time.monotonic() < deadline:
        run = client.get(
            f"/api/v1/projects/{project_id}/pipeline/{run_id}"
        ).json()
        if run["status"] in ("queued", "running"):
            time.sleep(0.05)
            continue
        assert run["status"] == "completed", run
        return
    raise AssertionError("pipeline did not finish")


def test_payload_unknown_project_returns_404(client: TestClient) -> None:
    response = client.get(
        "/api/v1/projects/00000000-0000-4000-8000-000000000000/figma/payload"
    )
    assert response.status_code == 404


def test_payload_without_manifest_returns_null(client: TestClient) -> None:
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/figma/payload")
    assert response.status_code == 200
    assert response.json() is None


def test_payload_structure_after_pipeline(client: TestClient) -> None:
    project_id = _create_project(client)
    _run_fixture_pipeline(client, project_id)

    response = client.get(f"/api/v1/projects/{project_id}/figma/payload")
    assert response.status_code == 200, response.text
    payload = response.json()

    assert payload["schema"] == "pixelpilot.figma-payload/1"
    assert payload["project"]["id"] == project_id
    assert payload["manifest_version"] >= 1

    # Design tokens the plugin renders with.
    color_names = {c["name"] for c in payload["tokens"]["colors"]}
    assert {"color/background", "color/text", "color/brand"} <= color_names
    for entry in payload["tokens"]["colors"]:
        assert entry["value"].startswith("#")
    assert payload["tokens"]["font_provenance"] in ("observed", "inferred", "unavailable")
    assert isinstance(payload["tokens"]["inferred_fields"], list)
    assert isinstance(payload["warnings"], list)

    # At least one frame carrying analysis-derived sections.
    frames = payload["frames"]
    assert frames, "payload must contain a frame"
    frame = frames[0]
    assert frame["width"] == 1440
    assert frame["background"].startswith("#")
    assert frame["sections"], "frame must contain sections"
    assert all(s["name"] for s in frame["sections"])

    # Responsive variants mirror the reference design breakpoints
    # (Desktop / Tablet / Mobile), one payload frame per width.
    widths = [f["width"] for f in frames]
    assert set(widths) <= {1440, 768, 390}
    assert 768 in widths and 390 in widths, widths
    tablet = next(f for f in frames if f["width"] == 768)
    mobile = next(f for f in frames if f["width"] == 390)
    assert tablet["name"].endswith("· Tablet")
    assert mobile["name"].endswith("· Mobile")

    # Buttons come from analysis controls or manifest components.
    assert payload["buttons"], "expected at least one button label"
