"""API tests for generating the design system from an analysis."""

import uuid

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _run_fixture_analysis(client: TestClient, project_id: str) -> str:
    submitted = client.post(
        f"/api/v1/projects/{project_id}/analyses",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    analysis_id = submitted.json()["id"]

    import time

    deadline = time.time() + 6.0
    while time.time() < deadline:
        current = client.get(
            f"/api/v1/projects/{project_id}/analyses/{analysis_id}"
        )
        assert current.status_code == 200, current.text
        if current.json()["status"] in ("completed", "failed", "cancelled"):
            assert current.json()["status"] == "completed", current.text
            return analysis_id
        time.sleep(0.05)
    raise AssertionError("analysis did not complete in time")


def test_generate_requires_completed_analysis(client: TestClient):
    project_id = _create_project(client)
    response = client.post(
        f"/api/v1/projects/{project_id}/manifests/generate"
    )
    assert response.status_code == 409, response.text
    assert "analysis" in response.json()["detail"].lower()


def test_generate_unknown_project_returns_404(client: TestClient):
    response = client.post(
        f"/api/v1/projects/{uuid.uuid4()}/manifests/generate"
    )
    assert response.status_code == 404, response.text


def test_generate_builds_manifest_from_fixture_analysis(client: TestClient):
    project_id = _create_project(client)
    _run_fixture_analysis(client, project_id)

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests/generate"
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["version"] == 1
    assert body["duplicate"] is False

    manifest = body["manifest"]
    assert manifest["schema_version"] == "1.0"
    assert manifest["extraction"]["status"] == "completed"
    assert manifest["extraction"]["tool"] == "pixelpilot-static-analyzer"

    # The fixture declares colors and typography in its <style> block.
    color_names = [style["name"] for style in manifest["styles"]["colors"]]
    assert "color/background" in color_names
    assert "color/text" in color_names
    assert any(name.startswith("font/") for name in [
        style["name"] for style in manifest["styles"]["typography"]
    ])

    # Buttons and form fields become components.
    component_names = [component["name"] for component in manifest["components"]]
    assert any(name.startswith("button/") for name in component_names)
    assert "input/field" in component_names

    # Sections become nodes under a single frame on one page.
    assert len(manifest["pages"]) == 1
    frame = next(n for n in manifest["nodes"] if n["id"] == "frame-root")
    assert len(frame["children"]) >= 2
    assert all(
        n["parent_id"] == "frame-root"
        for n in manifest["nodes"]
        if n["id"] in frame["children"]
    )

    # What static analysis cannot prove stays explicitly missing.
    assert "spacing_scale" in manifest["missing_fields"]
    assert "responsive_breakpoints" in manifest["missing_fields"]


def test_generate_is_idempotent_via_content_hash(client: TestClient):
    project_id = _create_project(client)
    _run_fixture_analysis(client, project_id)

    first = client.post(f"/api/v1/projects/{project_id}/manifests/generate")
    assert first.status_code == 201, first.text

    second = client.post(f"/api/v1/projects/{project_id}/manifests/generate")
    assert second.status_code == 200, second.text
    assert second.json()["duplicate"] is True
    assert second.json()["version"] == 1
    assert second.json()["content_hash"] == first.json()["content_hash"]


def test_latest_manifest_roundtrip(client: TestClient):
    project_id = _create_project(client)

    missing = client.get(f"/api/v1/projects/{project_id}/manifests/latest")
    assert missing.status_code == 200, missing.text
    assert missing.json() is None

    _run_fixture_analysis(client, project_id)
    generated = client.post(
        f"/api/v1/projects/{project_id}/manifests/generate"
    )
    assert generated.status_code == 201, generated.text

    latest = client.get(f"/api/v1/projects/{project_id}/manifests/latest")
    assert latest.status_code == 200, latest.text
    assert latest.json()["id"] == generated.json()["id"]

    versions = client.get(f"/api/v1/projects/{project_id}/manifests")
    assert versions.status_code == 200, versions.text
    assert versions.json()["total"] == 1
