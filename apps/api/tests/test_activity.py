"""API tests for the agent activity feed (Screen 9)."""

import time
import uuid

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient) -> str:
    response = client.post("/api/v1/projects", json=valid_project_payload())
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_activity_unknown_project_returns_404(client: TestClient):
    response = client.get(f"/api/v1/projects/{uuid.uuid4()}/activity")
    assert response.status_code == 404, response.text


def test_activity_fresh_project_has_creation_event(client: TestClient):
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/activity")
    assert response.status_code == 200, response.text
    feed = response.json()
    assert feed["total"] == 1
    assert len(feed["events"]) == 1
    event = feed["events"][0]
    assert event["stage"] == "project"
    assert event["event"] == "created"
    assert "created" in event["message"].lower()


def test_activity_aggregates_full_pipeline(client: TestClient):
    project_id = _create_project(client)

    submitted = client.post(
        f"/api/v1/projects/{project_id}/analyses",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    analysis_id = submitted.json()["id"]
    deadline = time.time() + 6.0
    while time.time() < deadline:
        current = client.get(
            f"/api/v1/projects/{project_id}/analyses/{analysis_id}"
        )
        if current.json()["status"] in ("completed", "failed", "cancelled"):
            break
        time.sleep(0.05)

    assert (
        client.post(f"/api/v1/projects/{project_id}/manifests/generate").status_code
        == 201
    )
    assert (
        client.post(f"/api/v1/projects/{project_id}/generation").status_code == 201
    )
    assert client.post(f"/api/v1/projects/{project_id}/qa").status_code == 202
    deadline = time.time() + 180.0
    while time.time() < deadline:
        run = client.get(f"/api/v1/projects/{project_id}/qa").json()
        if run["status"] in ("completed", "failed"):
            break
        time.sleep(0.3)
    assert run["status"] == "completed", run.get("error_message")

    feed = client.get(f"/api/v1/projects/{project_id}/activity").json()
    stages = {event["stage"] for event in feed["events"]}
    assert {"project", "analysis", "design-system", "code", "qa"} <= stages

    # Newest first.
    timestamps = [event["at"] for event in feed["events"]]
    assert timestamps == sorted(timestamps, reverse=True)

    # Key events carry real outcomes.
    messages = [event["message"] for event in feed["events"]]
    assert any("Analysis completed" in m for m in messages)
    assert any("Design manifest v" in m for m in messages)
    assert any("Code generated" in m for m in messages)
    assert any("QA completed" in m for m in messages)

    statuses = {event["status"] for event in feed["events"]}
    assert statuses <= {"info", "success", "error"}

    # Limit respected.
    limited = client.get(
        f"/api/v1/projects/{project_id}/activity?limit=3"
    ).json()
    assert len(limited["events"]) == 3
    assert limited["total"] == feed["total"]
