"""API tests for dashboard workflow metrics (Screen 1)."""

import time
import uuid
from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.models.qa import QARun
from tests.conftest import valid_project_payload


def _create_project(client: TestClient) -> str:
    response = client.post("/api/v1/projects", json=valid_project_payload())
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_stats_zero_on_fresh_install(client: TestClient):
    response = client.get("/api/v1/stats/dashboard")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["projects_total"] == 0
    assert body["analyses_completed"] == 0
    assert body["files_generated"] == 0
    assert body["qa_pass_rate"] == 0.0


def test_stats_counts_project(client: TestClient):
    _create_project(client)
    body = client.get("/api/v1/stats/dashboard").json()
    assert body["projects_total"] == 1


def test_stats_after_pipeline_and_regenerate(
    client: TestClient, database
):
    project_id = _create_project(client)

    submitted = client.post(
        f"/api/v1/projects/{project_id}/analyses",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    deadline = time.time() + 6.0
    while time.time() < deadline:
        current = client.get(
            f"/api/v1/projects/{project_id}/analyses/{submitted.json()['id']}"
        )
        if current.json()["status"] in ("completed", "failed", "cancelled"):
            break
        time.sleep(0.05)
    assert current.json()["status"] == "completed", current.text

    assert (
        client.post(f"/api/v1/projects/{project_id}/manifests/generate").status_code
        == 201
    )
    first = client.post(f"/api/v1/projects/{project_id}/generation")
    assert first.status_code == 201, first.text
    second = client.post(f"/api/v1/projects/{project_id}/generation")
    assert second.status_code == 201, second.text

    # Seed one passing and one failing QA run directly (fast, no npm).
    with database.session_factory() as session:
        session.add(
            QARun(
                project_id=uuid.UUID(project_id),
                status="completed",
                checks=[],
                passed_count=9,
                failed_count=0,
                skipped_count=4,
                fix_attempts=0,
                fixes_applied=[],
                created_at=datetime.now(timezone.utc),
                finished_at=datetime.now(timezone.utc),
            )
        )
        session.add(
            QARun(
                project_id=uuid.UUID(project_id),
                status="completed",
                checks=[],
                passed_count=7,
                failed_count=2,
                skipped_count=4,
                fix_attempts=1,
                fixes_applied=[],
                created_at=datetime.now(timezone.utc),
                finished_at=datetime.now(timezone.utc),
            )
        )
        session.commit()

    body = client.get("/api/v1/stats/dashboard").json()
    assert body["projects_total"] == 1
    assert body["analyses_completed"] == 1
    assert body["analyses_active"] == 0
    assert body["manifests_total"] == 1
    assert body["generation_runs_completed"] == 2
    # Regenerations must NOT double-count: only the latest run's files.
    assert body["files_generated"] == second.json()["file_count"]
    assert body["qa_runs_completed"] == 2
    assert body["qa_checks_passed"] == 16
    assert body["qa_checks_failed"] == 2
    # 1 of 2 runs fully green → 50%
    assert body["qa_pass_rate"] == 50.0


def test_stats_daily_buckets_and_recent_events(client: TestClient):
    """Dashboard extras: 30-day buckets, week count, aggregated event feed."""
    project_id = _create_project(client)

    body = client.get("/api/v1/stats/dashboard").json()

    # 30-day zero-filled calendar buckets ending today (UTC).
    buckets = body["projects_created_daily"]
    assert len(buckets) == 30
    assert buckets[-1]["count"] >= 1  # the project created today
    assert all(bucket["count"] >= 0 for bucket in buckets)
    assert body["projects_created_last7_days"] >= 1

    gen_buckets = body["generations_completed_daily"]
    assert len(gen_buckets) == 30

    # No workflow activity yet → empty feed, no fabricated events.
    assert body["recent_events"] == []

    # Run an analysis so at least one real event exists.
    submitted = client.post(
        f"/api/v1/projects/{project_id}/analyses",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    import time

    deadline = time.time() + 6.0
    while time.time() < deadline:
        current = client.get(
            f"/api/v1/projects/{project_id}/analyses/{submitted.json()['id']}"
        )
        if current.json()["status"] in ("completed", "failed", "cancelled"):
            break
        time.sleep(0.05)
    assert current.json()["status"] == "completed", current.text

    body = client.get("/api/v1/stats/dashboard").json()
    events = body["recent_events"]
    assert 1 <= len(events) <= 5
    event = events[0]
    assert event["project_id"] == project_id
    assert event["project_name"]  # real project name, not a placeholder
    assert event["stage"] == "analysis"
    assert event["status"] == "completed"
    assert event["at"]
    # Newest first.
    assert events == sorted(events, key=lambda e: e["at"], reverse=True)
