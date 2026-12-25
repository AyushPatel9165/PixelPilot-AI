"""API tests for export & delivery (Screen 10)."""

import io
import json
import time
import uuid
import zipfile

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient) -> str:
    response = client.post("/api/v1/projects", json=valid_project_payload())
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _generate(client: TestClient, project_id: str) -> None:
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
    assert (
        client.post(f"/api/v1/projects/{project_id}/manifests/generate").status_code
        == 201
    )
    assert (
        client.post(f"/api/v1/projects/{project_id}/generation").status_code == 201
    )


def test_source_export_requires_generation(client: TestClient):
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/export/source.zip")
    assert response.status_code == 409, response.text
    assert "generation" in response.json()["detail"].lower()


def test_export_unknown_project_returns_404(client: TestClient):
    response = client.get(f"/api/v1/projects/{uuid.uuid4()}/export/source.zip")
    assert response.status_code == 404, response.text
    response = client.get(f"/api/v1/projects/{uuid.uuid4()}/export/archive.json")
    assert response.status_code == 404, response.text


def test_source_zip_contains_project_and_excludes_build_artifacts(client: TestClient):
    project_id = _create_project(client)
    _generate(client, project_id)

    response = client.get(f"/api/v1/projects/{project_id}/export/source.zip")
    assert response.status_code == 200, response.text[:300]
    assert response.headers["content-type"] == "application/zip"
    assert "attachment" in response.headers["content-disposition"]

    archive = zipfile.ZipFile(io.BytesIO(response.content))
    names = archive.namelist()
    assert "package.json" in names
    assert "src/App.tsx" in names
    assert "README.md" in names
    assert "vite.config.ts" in names
    # Build output and dependencies never ship.
    assert not any(n.startswith("node_modules/") for n in names)
    assert not any(n.startswith("dist/") for n in names)

    package = json.loads(archive.read("package.json"))
    assert "react" in package["dependencies"]


def test_archive_json_covers_all_stages(client: TestClient):
    project_id = _create_project(client)
    _generate(client, project_id)

    response = client.get(f"/api/v1/projects/{project_id}/export/archive.json")
    assert response.status_code == 200, response.text[:300]
    assert "attachment" in response.headers["content-disposition"]

    document = response.json()
    assert document["schema"] == "pixelpilot.project-archive/1"
    assert document["project"]["id"] == project_id
    assert len(document["analyses"]) >= 1
    assert document["analyses"][0]["status"] == "completed"
    assert document["analyses"][0]["result"], "analysis result included"
    assert len(document["design_manifests"]) >= 1
    assert document["design_manifests"][0]["version"] == 1
    assert document["design_manifests"][0]["manifest"]["schema_version"]
    assert len(document["generation_runs"]) >= 1
    assert document["generation_runs"][0]["status"] == "completed"
    assert document["generation_runs"][0]["file_count"] > 10
    # The archive embeds the design-validation checklist: every check with
    # its status and reason, so the export is self-verifying.
    validation = document["design_validation"]
    assert validation["project_id"] == project_id
    assert validation["status"] in ("passed", "completed_with_warnings", "failed")
    assert validation["summary"]["total"] == len(validation["checks"]) > 0
    for check in validation["checks"]:
        assert check["id"] and check["label"]
        assert check["status"] in ("passed", "warning", "failed", "skipped", "unverified")
        assert check["detail"]
