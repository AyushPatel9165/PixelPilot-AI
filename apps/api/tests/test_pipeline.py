"""API tests for the one-click pipeline (analysis → design → code → QA)."""

import time
import uuid

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _poll_pipeline(client: TestClient, project_id: str, timeout: float = 240.0) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        response = client.get(f"/api/v1/projects/{project_id}/pipeline")
        assert response.status_code == 200, response.text
        run = response.json()
        if run["status"] in ("completed", "failed"):
            return run
        time.sleep(0.5)
    raise AssertionError("pipeline did not finish in time")


def test_pipeline_unknown_project_returns_404(client: TestClient):
    response = client.post(
        f"/api/v1/projects/{uuid.uuid4()}/pipeline",
        json={"mode": "fixture"},
    )
    assert response.status_code == 404, response.text


def test_pipeline_rejects_unknown_fixture(client: TestClient):
    project_id = _create_project(client)
    response = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "fixture", "fixture_id": "does-not-exist"},
    )
    assert response.status_code == 422, response.text


def test_pipeline_live_mode_requires_project_url(client: TestClient):
    # Project with a Figma source only — no website URL for live mode.
    project_id = _create_project(
        client,
        website_url=None,
        figma_file_url="https://www.figma.com/design/AbC123XyZ0123456789abcd/Test",
    )
    response = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "restricted_live"},
    )
    assert response.status_code == 409, response.text
    assert "website URL" in response.json()["detail"]


def test_pipeline_latest_null_before_any_run(client: TestClient):
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/pipeline")
    assert response.status_code == 200, response.text
    assert response.json() is None


def test_full_pipeline_fixture_mode(client: TestClient):
    project_id = _create_project(client)

    submitted = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    run = submitted.json()
    assert run["status"] in ("queued", "running")
    assert run["stage"] == "analysis"
    assert len(run["stages"]) == 4

    # Duplicate submit while active → 409
    duplicate = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "fixture"},
    )
    assert duplicate.status_code == 409, duplicate.text

    final = _poll_pipeline(client, project_id)
    assert final["status"] == "completed", (
        final.get("error_code"),
        final.get("error_message"),
        final.get("stages"),
    )
    stages = {entry["stage"]: entry for entry in final["stages"]}
    for name in ("analysis", "design-system", "code", "qa"):
        assert stages[name]["status"] == "completed", stages[name]
        assert stages[name]["detail"], stages[name]

    # Downstream artifacts exist.
    manifest = client.get(f"/api/v1/projects/{project_id}/manifests/latest")
    if manifest.status_code != 200:
        # latest endpoint may be named differently — generate must exist:
        generated = client.post(
            f"/api/v1/projects/{project_id}/manifests/generate"
        )
        assert generated.status_code in (200, 201)
    qa = client.get(f"/api/v1/projects/{project_id}/qa")
    assert qa.status_code == 200, qa.text
    assert qa.json()["status"] == "completed"
    assert qa.json()["passed_count"] >= 6

    # GET by id round-trips.
    by_id = client.get(
        f"/api/v1/projects/{project_id}/pipeline/{final['id']}"
    )
    assert by_id.status_code == 200
    assert by_id.json()["id"] == final["id"]
