"""End-to-end API tests for the analysis job endpoints."""

import time
import uuid

from fastapi.testclient import TestClient

from app.db.database import Database, utc_now
from app.models.analysis import Analysis
from tests.conftest import valid_project_payload

TERMINAL = ("completed", "failed", "cancelled")


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _submit(client: TestClient, project_id: str, body: dict) -> dict:
    response = client.post(f"/api/v1/projects/{project_id}/analyses", json=body)
    return response


def _wait_terminal(client: TestClient, project_id: str, analysis_id: str, timeout=6.0) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        response = client.get(
            f"/api/v1/projects/{project_id}/analyses/{analysis_id}"
        )
        assert response.status_code == 200, response.text
        data = response.json()
        if data["status"] in TERMINAL:
            return data
        time.sleep(0.05)
    raise AssertionError("analysis did not reach a terminal state in time")


def test_submit_fixture_analysis_completes(client: TestClient):
    project_id = _create_project(client)

    response = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    assert response.status_code == 202, response.text
    queued = response.json()
    assert queued["status"] == "queued"
    assert queued["attempt_number"] == 1
    assert queued["mode"] == "fixture"

    done = _wait_terminal(client, project_id, queued["id"])
    assert done["status"] == "completed"
    assert done["progress"] == 100
    assert done["result"] is not None
    assert done["result"]["mode"] == "fixture"
    assert done["error_code"] is None


def test_submit_unknown_fixture_rejected(client: TestClient):
    project_id = _create_project(client)
    response = _submit(client, project_id, {"mode": "fixture", "fixture_id": "nope"})
    assert response.status_code == 422, response.text


def test_submit_unknown_project_returns_404(client: TestClient):
    response = _submit(
        client,
        str(uuid.uuid4()),
        {"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert response.status_code == 404, response.text


def test_duplicate_submit_conflict(client: TestClient):
    project_id = _create_project(client)
    first = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    assert first.status_code == 202, first.text

    second = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    assert second.status_code == 409, second.text

    _wait_terminal(client, project_id, first.json()["id"])


def test_get_analysis_scoped_to_project(client: TestClient):
    project_a = _create_project(client, name="Project A")
    project_b = _create_project(client, name="Project B")

    submitted = _submit(
        client, project_a, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    analysis_id = submitted.json()["id"]

    wrong_scope = client.get(f"/api/v1/projects/{project_b}/analyses/{analysis_id}")
    assert wrong_scope.status_code == 404, wrong_scope.text

    right_scope = client.get(f"/api/v1/projects/{project_a}/analyses/{analysis_id}")
    assert right_scope.status_code == 200, right_scope.text

    _wait_terminal(client, project_a, analysis_id)


def test_list_analyses_paginated_newest_first(client: TestClient):
    project_id = _create_project(client)

    first = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    _wait_terminal(client, project_id, first.json()["id"])
    second = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    _wait_terminal(client, project_id, second.json()["id"])

    response = client.get(f"/api/v1/projects/{project_id}/analyses")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["total"] == 2
    assert body["page"] == 1
    assert body["page_size"] == 20
    ids = [item["id"] for item in body["items"]]
    assert ids == [second.json()["id"], first.json()["id"]]


def test_cancel_queued_analysis(client: TestClient):
    project_id = _create_project(client)
    submitted = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    analysis_id = submitted.json()["id"]

    response = client.post(
        f"/api/v1/projects/{project_id}/analyses/{analysis_id}/cancel"
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "cancelled"


def test_cancel_finished_analysis_conflict(client: TestClient):
    project_id = _create_project(client)
    submitted = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    analysis_id = submitted.json()["id"]
    _wait_terminal(client, project_id, analysis_id)

    response = client.post(
        f"/api/v1/projects/{project_id}/analyses/{analysis_id}/cancel"
    )
    assert response.status_code == 409, response.text


def test_retry_failed_analysis_via_api(client: TestClient, database: Database):
    project_id = _create_project(client)

    # Seed a failed run the way a crashed execution would leave it behind.
    failed_id = uuid.uuid4()
    now = utc_now()
    with database.session_factory() as session:
        session.add(
            Analysis(
                id=failed_id,
                project_id=uuid.UUID(project_id),
                mode="fixture",
                fixture_id="landing-v1",
                status="failed",
                progress=100,
                attempt_number=1,
                error_code="boom",
                error_message="boom",
                created_at=now,
                updated_at=now,
                finished_at=now,
            )
        )
        session.commit()

    response = client.post(
        f"/api/v1/projects/{project_id}/analyses/{failed_id}/retry"
    )
    assert response.status_code == 202, response.text
    assert response.json()["attempt_number"] == 2

    done = _wait_terminal(client, project_id, str(failed_id))
    assert done["status"] == "completed"
    assert done["attempt_number"] == 2


def test_retry_non_failed_conflict(client: TestClient):
    project_id = _create_project(client)
    submitted = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    analysis_id = submitted.json()["id"]
    _wait_terminal(client, project_id, analysis_id)

    response = client.post(
        f"/api/v1/projects/{project_id}/analyses/{analysis_id}/retry"
    )
    assert response.status_code == 409, response.text


def test_restricted_live_requires_website_url(client: TestClient):
    project_id = _create_project(
        client,
        website_url=None,
        screenshots=[{"name": "shot.png", "type": "image/png", "size": 1024}],
    )
    response = _submit(
        client, project_id, {"mode": "restricted_live", "fixture_id": None}
    )
    assert response.status_code == 422, response.text
    # Screenshot-only projects get the honest "not supported yet" wording:
    # no vision model is configured, so screenshots are never analysed.
    assert "not supported yet" in response.json()["detail"]
    assert "no vision model is configured" in response.json()["detail"]


def test_analysis_list_excludes_missing_project(client: TestClient):
    response = client.get(f"/api/v1/projects/{uuid.uuid4()}/analyses")
    assert response.status_code == 404, response.text


def test_analysis_viewport_screenshot_route_confinement(client: TestClient, monkeypatch, tmp_path):
    from app.api.routes import analyses as analyses_route

    monkeypatch.setattr(analyses_route, "ANALYSIS_SCREENSHOT_DIR", tmp_path)
    project_id = _create_project(client)
    other_project_id = _create_project(client)
    submitted = _submit(
        client, project_id, {"mode": "fixture", "fixture_id": "landing-v1"}
    )
    analysis_id = submitted.json()["id"]
    _wait_terminal(client, project_id, analysis_id)

    # Disallowed viewport names rejected.
    bad = client.get(f"/api/v1/projects/{project_id}/analyses/{analysis_id}/screenshots/evil")
    assert bad.status_code == 404

    # Missing file returns 404.
    missing = client.get(f"/api/v1/projects/{project_id}/analyses/{analysis_id}/screenshots/desktop")
    assert missing.status_code == 404

    # Stored file serves only for matching project+analysis.
    shot_dir = tmp_path / project_id / analysis_id
    shot_dir.mkdir(parents=True, exist_ok=True)
    png_bytes = b"\x89PNG\r\n\x1a\n"
    (shot_dir / "desktop.png").write_bytes(png_bytes)

    ok = client.get(f"/api/v1/projects/{project_id}/analyses/{analysis_id}/screenshots/desktop")
    assert ok.status_code == 200
    assert ok.content == png_bytes

    wrong_project = client.get(
        f"/api/v1/projects/{other_project_id}/analyses/{analysis_id}/screenshots/desktop"
    )
    assert wrong_project.status_code == 404

