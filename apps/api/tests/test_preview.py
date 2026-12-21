"""API tests for Live Preview (Screen 8)."""

import time
import uuid

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient) -> str:
    response = client.post("/api/v1/projects", json=valid_project_payload())
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _build_app(client: TestClient, project_id: str) -> None:
    """Analysis → manifest → generation → QA (which runs the build)."""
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
            assert current.json()["status"] == "completed", current.text
            break
        time.sleep(0.05)
    else:
        raise AssertionError("analysis did not complete in time")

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
            assert run["status"] == "completed", run.get("error_message")
            build = next(
                (c for c in run["checks"] if c["id"] == "build"), None
            )
            assert build is not None and build["status"] == "passed", (
                build and build["details"]
            )
            return
        time.sleep(0.3)
    raise AssertionError("QA did not finish in time")


def test_preview_requires_build(client: TestClient):
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/preview/")
    assert response.status_code == 409, response.text
    assert "build" in response.json()["detail"].lower()


def test_preview_unknown_project_returns_404(client: TestClient):
    response = client.get(f"/api/v1/projects/{uuid.uuid4()}/preview/")
    assert response.status_code == 404, response.text


def test_preview_serves_built_app(client: TestClient):
    project_id = _create_project(client)
    _build_app(client, project_id)

    index = client.get(f"/api/v1/projects/{project_id}/preview/")
    assert index.status_code == 200, index.text
    assert '<div id="root">' in index.text
    assert 'type="module"' in index.text

    # Relative asset base so the bundle resolves under the preview prefix.
    import re

    match = re.search(r'src="\./assets/([^"]+\.js)"', index.text)
    assert match, index.text[:500]
    asset = client.get(
        f"/api/v1/projects/{project_id}/preview/assets/{match.group(1)}"
    )
    assert asset.status_code == 200, asset.text
    assert len(asset.content) > 1000


def test_preview_blocks_path_traversal(client: TestClient):
    project_id = _create_project(client)
    _build_app(client, project_id)

    response = client.get(
        f"/api/v1/projects/{project_id}/preview/..%2F..%2F..%2Fetc%2Fpasswd"
    )
    assert response.status_code in (404, 403), response.status_code

    missing = client.get(
        f"/api/v1/projects/{project_id}/preview/assets/nope.js"
    )
    assert missing.status_code == 404, missing.status_code
