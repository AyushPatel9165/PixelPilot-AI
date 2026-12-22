"""API tests for code generation from a design manifest."""

import json
import time
import uuid
from pathlib import Path

from fastapi.testclient import TestClient

from app.services.code_generator import GENERATED_ROOT
from tests.conftest import valid_project_payload


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _prepare_manifest(client: TestClient, project_id: str) -> None:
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

    generated = client.post(f"/api/v1/projects/{project_id}/manifests/generate")
    assert generated.status_code == 201, generated.text


def test_generate_code_requires_manifest(client: TestClient):
    project_id = _create_project(client)
    response = client.post(f"/api/v1/projects/{project_id}/generation")
    assert response.status_code == 404, response.text


def test_generate_unknown_project_returns_404(client: TestClient):
    response = client.post(f"/api/v1/projects/{uuid.uuid4()}/generation")
    assert response.status_code == 404, response.text


def test_full_pipeline_analysis_manifest_code(client: TestClient):
    project_id = _create_project(client)
    _prepare_manifest(client, project_id)

    response = client.post(f"/api/v1/projects/{project_id}/generation")
    assert response.status_code == 201, response.text
    run = response.json()
    assert run["status"] == "completed"
    assert run["error_code"] is None
    assert run["file_count"] == len(run["files"]) > 10
    assert run["manifest_version"] == 1
    assert run["started_at"] is not None
    assert run["finished_at"] is not None

    expected = {
        "package.json",
        "vite.config.ts",
        "tsconfig.json",
        "tailwind.config.js",
        "postcss.config.js",
        "index.html",
        "README.md",
        ".gitignore",
        "src/main.tsx",
        "src/App.tsx",
        "src/index.css",
        "src/tokens.ts",
        "src/vite-env.d.ts",
        "src/components/Button.tsx",
        "src/components/Section.tsx",
        "src/pages/Page1.tsx",
    }
    assert expected.issubset(set(run["files"]))

    # The generated project exists on disk and its package.json is valid.
    root = GENERATED_ROOT / project_id
    package = json.loads((root / "package.json").read_text(encoding="utf-8"))
    assert "react" in package["dependencies"]
    assert package["scripts"]["build"].startswith("tsc")
    assert (root / "src" / "pages" / "Page1.tsx").exists()

    # Tokens were projected from the manifest into CSS custom properties.
    css = (root / "src" / "index.css").read_text(encoding="utf-8")
    assert "--pp-color-background" in css
    assert "--pp-color-text" in css
    assert "--pp-color-brand" in css

    # README discloses any fallback roles honestly.
    readme = (root / "README.md").read_text(encoding="utf-8")
    assert "Fallback disclosure" in readme


def test_latest_and_by_id_roundtrip(client: TestClient):
    project_id = _create_project(client)

    missing = client.get(f"/api/v1/projects/{project_id}/generation")
    assert missing.status_code == 200, missing.text
    assert missing.json() is None

    _prepare_manifest(client, project_id)
    created = client.post(f"/api/v1/projects/{project_id}/generation")
    assert created.status_code == 201, created.text
    run_id = created.json()["id"]

    latest = client.get(f"/api/v1/projects/{project_id}/generation")
    assert latest.status_code == 200, latest.text
    assert latest.json()["id"] == run_id

    by_id = client.get(f"/api/v1/projects/{project_id}/generation/{run_id}")
    assert by_id.status_code == 200, by_id.text
    assert by_id.json()["file_count"] == created.json()["file_count"]

    foreign = client.get(
        f"/api/v1/projects/{uuid.uuid4()}/generation/{run_id}"
    )
    assert foreign.status_code == 404, foreign.text


def test_second_generation_refreshes_artifacts(client: TestClient):
    project_id = _create_project(client)
    _prepare_manifest(client, project_id)

    first = client.post(f"/api/v1/projects/{project_id}/generation")
    assert first.status_code == 201, first.text

    second = client.post(f"/api/v1/projects/{project_id}/generation")
    assert second.status_code == 201, second.text
    assert second.json()["status"] == "completed"
    assert second.json()["id"] != first.json()["id"]

    versions = client.get(f"/api/v1/projects/{project_id}/generation")
    assert versions.status_code == 200
    assert versions.json()["id"] == second.json()["id"]


def test_read_generated_file_roundtrip(client: TestClient):
    project_id = _create_project(client)
    _prepare_manifest(client, project_id)
    generated = client.post(f"/api/v1/projects/{project_id}/generation")
    assert generated.status_code == 201, generated.text

    response = client.get(
        f"/api/v1/projects/{project_id}/generation/file",
        params={"path": "package.json"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["path"] == "package.json"
    assert body["size_bytes"] == len(body["content"].encode())
    assert "scripts" in body["content"]


def test_read_generated_file_blocks_traversal(client: TestClient):
    project_id = _create_project(client)
    _prepare_manifest(client, project_id)
    generated = client.post(f"/api/v1/projects/{project_id}/generation")
    assert generated.status_code == 201, generated.text

    for evil in ("../../etc/passwd", "../.env", "/etc/passwd", ".."):
        response = client.get(
            f"/api/v1/projects/{project_id}/generation/file",
            params={"path": evil},
        )
        assert response.status_code == 404, (evil, response.text)


def test_read_generated_file_unknown_project(client: TestClient):
    response = client.get(
        f"/api/v1/projects/{uuid.uuid4()}/generation/file",
        params={"path": "package.json"},
    )
    assert response.status_code == 404, response.text


def test_read_generated_file_missing_file(client: TestClient):
    project_id = _create_project(client)
    _prepare_manifest(client, project_id)
    generated = client.post(f"/api/v1/projects/{project_id}/generation")
    assert generated.status_code == 201, generated.text

    response = client.get(
        f"/api/v1/projects/{project_id}/generation/file",
        params={"path": "does-not-exist.tsx"},
    )
    assert response.status_code == 404, response.text


def test_page_module_skips_section_import_when_no_blocks():
    """Sparse pages (zero sections) must not import an unused Section —
    the generated tsconfig enables noUnusedLocals and QA typecheck fails."""
    from app.services.code_generator import _build_page_module

    empty = _build_page_module(
        index=1, page_name="Home", site_title="Site",
        page_description="desc", blocks=[], primary_font=None,
    )
    assert "components/Section" not in empty
    assert "Button" in empty  # header buttons always render
    assert "No content sections were observed" in empty

    populated = _build_page_module(
        index=1, page_name="Home", site_title="Site",
        page_description="desc", blocks=[("id", "Heading", "Body")],
        primary_font=None,
    )
    assert "components/Section" in populated
    assert "<Section" in populated
