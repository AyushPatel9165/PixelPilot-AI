"""Tests for the one-input website → Figma + code agent."""

import io
import time
import uuid
import zipfile

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _poll_pipeline(client: TestClient, project_id: str, timeout: float = 300.0) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        response = client.get(f"/api/v1/projects/{project_id}/pipeline")
        assert response.status_code == 200, response.text
        run = response.json()
        if run["status"] in ("completed", "failed"):
            return run
        time.sleep(0.5)
    raise AssertionError("pipeline did not finish in time")


# ── POST /agents/run ────────────────────────────────────────────────


def test_run_agent_with_full_url_creates_project_and_pipeline(
    client: TestClient,
):
    response = client.post(
        "/api/v1/agents/run",
        json={"reference": "https://example.com/"},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["website_url"].startswith("https://example.com")
    assert body["mode"] == "restricted_live"
    assert body["name"].strip(), "derived project name must not be blank"
    assert response.headers["location"].endswith(body["project_id"])

    project = client.get(f"/api/v1/projects/{body['project_id']}")
    assert project.status_code == 200, project.text
    assert project.json()["website_url"] == body["website_url"]

    run = client.get(f"/api/v1/projects/{body['project_id']}/pipeline")
    assert run.status_code == 200, run.text
    assert run.json()["id"] == body["pipeline_run_id"]
    assert run.json()["status"] in ("queued", "running")
    assert run.json()["mode"] == "restricted_live"


def test_run_agent_rejects_invalid_references(client: TestClient):
    for reference in ("ftp://example.com", "not a valid name !!", "http://"):
        response = client.post(
            "/api/v1/agents/run", json={"reference": reference}
        )
        assert response.status_code == 422, (reference, response.text)
        detail = response.json()["detail"]
        assert detail["error"] == "invalid_reference"


def test_run_agent_rejects_blank_reference(client: TestClient):
    response = client.post("/api/v1/agents/run", json={"reference": "   "})
    assert response.status_code == 422, response.text


def test_run_agent_unresolvable_name_returns_422(client: TestClient):
    response = client.post(
        "/api/v1/agents/run",
        json={"reference": "zzznotarealsite987654"},
    )
    assert response.status_code == 422, response.text
    detail = response.json()["detail"]
    assert detail["error"] == "invalid_reference"
    assert "full URL" in detail["message"]


def test_run_agent_unknown_extra_field_rejected(client: TestClient):
    response = client.post(
        "/api/v1/agents/run",
        json={"reference": "https://example.com", "mode": "fixture"},
    )
    assert response.status_code == 422, response.text


# ── GET /projects/{id}/design-validation ────────────────────────────


def test_design_validation_empty_project_reports_failures(
    client: TestClient,
):
    project_id = _create_project(client)
    response = client.get(
        f"/api/v1/projects/{project_id}/design-validation"
    )
    assert response.status_code == 200, response.text
    report = response.json()
    assert report["schema"] == "pixelpilot.design-validation/1"
    assert report["project_id"] == project_id
    assert report["status"] == "failed"
    assert report["summary"]["failed"] >= 9
    assert report["summary"]["total"] == len(report["checks"])

    check_ids = {check["id"] for check in report["checks"]}
    assert {
        "analysis_complete",
        "design_manifest",
        "color_tokens",
        "typography",
        "spacing_disclosure",
        "figma_payload",
        "frame_dimensions",
        "payload_tokens",
        "buttons_extracted",
        "code_generated",
        "qa_validation",
    } <= check_ids
    for check in report["checks"]:
        assert check["status"] in ("passed", "warning", "failed", "skipped", "unverified")
        assert check["label"] and check["detail"]


def test_design_validation_unknown_project_returns_404(client: TestClient):
    response = client.get(
        f"/api/v1/projects/{uuid.uuid4()}/design-validation"
    )
    assert response.status_code == 404, response.text

    response = client.get("/api/v1/projects/not-a-uuid/design-validation")
    assert response.status_code == 404, response.text


def test_design_validation_after_full_pipeline_passes(client: TestClient):
    project_id = _create_project(client)
    submitted = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text

    run = _poll_pipeline(client, project_id)
    assert run["status"] == "completed", run.get("error_message")

    response = client.get(
        f"/api/v1/projects/{project_id}/design-validation"
    )
    assert response.status_code == 200, response.text
    report = response.json()
    assert report["summary"]["failed"] == 0, report["summary"]
    expected_status = (
        "completed_with_warnings" if report["summary"]["warning"] > 0 else "passed"
    )
    assert report["status"] == expected_status, report
    assert report["summary"]["passed"] >= 9, report["summary"]

    by_id = {check["id"]: check for check in report["checks"]}
    assert by_id["analysis_complete"]["status"] == "passed"
    assert by_id["color_tokens"]["status"] == "passed"
    assert by_id["frame_dimensions"]["status"] == "passed"
    assert by_id["code_generated"]["status"] == "passed"
    assert by_id["qa_validation"]["status"] == "passed"
    # Honest disclosure: static-analysis gaps surface as warnings, not lies.
    assert by_id["spacing_disclosure"]["status"] in ("passed", "warning")


# ── GET /projects/{id}/export/agent.zip ─────────────────────────────


def test_agent_bundle_requires_generation(client: TestClient):
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/export/agent.zip")
    assert response.status_code == 409, response.text
    assert "generation" in response.json()["detail"].lower()


def test_agent_bundle_unknown_project_returns_404(client: TestClient):
    response = client.get(
        f"/api/v1/projects/{uuid.uuid4()}/export/agent.zip"
    )
    assert response.status_code == 404, response.text


def test_agent_bundle_contains_all_deliverables(client: TestClient):
    project_id = _create_project(client)
    submitted = client.post(
        f"/api/v1/projects/{project_id}/pipeline",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    run = _poll_pipeline(client, project_id)
    assert run["status"] == "completed", run.get("error_message")

    response = client.get(f"/api/v1/projects/{project_id}/export/agent.zip")
    assert response.status_code == 200, response.text
    assert response.headers["content-type"] == "application/zip"
    disposition = response.headers["content-disposition"]
    assert "pixelpilot-agent-" in disposition

    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        names = set(archive.namelist())
        assert {
            "README.md",
            "reports/VALIDATION.md",
            "reports/validation.json",
            "figma/payload.json",
            "figma/README.md",
            "code/package.json",
        } <= names, sorted(names)
        assert any(name.startswith("code/src/") for name in names)

        readme = archive.read("README.md").decode("utf-8")
        assert "PixelPilot AI — Agent Deliverable" in readme

        validation_md = archive.read("reports/VALIDATION.md").decode("utf-8")
        assert "PixelPilot Design Validation" in validation_md
        assert "QA validation passed" in validation_md

        import json as _json

        report = _json.loads(archive.read("reports/validation.json"))
        assert report["summary"]["failed"] == 0
        expected_status = (
            "completed_with_warnings" if report["summary"]["warning"] > 0 else "passed"
        )
        assert report["status"] == expected_status, report["summary"]

        payload = _json.loads(archive.read("figma/payload.json"))
        assert payload["schema"] == "pixelpilot.figma-payload/1"
        assert payload["frames"], "payload must include frames"


def test_run_agent_rejects_garbage_bare_name(client: TestClient):
    """Punctuation soup must422 — never sanitise into a different domain.

    Regression: '!!!bad!!!' used to strip down to 'bad' and resolve to
    a live site, creating a junk project from garbage input.
    """
    before = client.get("/api/v1/projects", params={"page_size": 100}).json()[
        "total"
    ]
    response = client.post(
        "/api/v1/agents/run",
        json={"reference": "!!!bad!!!"},
    )
    assert response.status_code == 422, response.text
    detail = response.json()["detail"]
    assert detail["error"] == "invalid_reference"
    after = client.get("/api/v1/projects", params={"page_size": 100}).json()[
        "total"
    ]
    assert after == before, "no project may be created from garbage input"
