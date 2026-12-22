"""Binary screenshot upload: store, serve, delete (B2 / R13 approval)."""

import shutil
import uuid
from pathlib import Path

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"pixel-pilot-test-bytes" * 4
SAFE_SVG = b'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'
UPLOAD_ROOT = Path(__file__).resolve().parents[1] / "data" / "screenshots"


def _create_project(client: TestClient) -> str:
    payload = valid_project_payload(
        website_url=None,
        screenshots=[{"name": "shot.png", "type": "image/png", "size": len(PNG_BYTES)}],
    )
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _cleanup(project_id: str) -> None:
    shutil.rmtree(UPLOAD_ROOT / project_id, ignore_errors=True)


def test_upload_serves_and_deletes_roundtrip(client: TestClient) -> None:
    project_id = _create_project(client)
    try:
        response = client.post(
            f"/api/v1/projects/{project_id}/screenshots/upload",
            files={"file": ("shot.png", PNG_BYTES, "image/png")},
        )
        assert response.status_code == 201, response.text
        entry = response.json()
        assert entry["id"]
        assert entry["name"] == "shot.png"
        assert entry["type"] == "image/png"
        assert entry["size"] == len(PNG_BYTES)
        assert entry["file_url"].endswith(f"/screenshots/{entry['id']}/file")

        # The upload upgraded the create-time metadata record (no duplicates).
        project = client.get(f"/api/v1/projects/{project_id}").json()
        assert len(project["screenshots"]) == 1
        assert project["screenshots"][0]["id"] == entry["id"]

        # Serve the bytes.
        served = client.get(entry["file_url"])
        assert served.status_code == 200, served.text
        assert served.content == PNG_BYTES
        assert served.headers["content-type"].startswith("image/png")

        # Delete removes the record and the stored file.
        deleted = client.delete(
            f"/api/v1/projects/{project_id}/screenshots/{entry['id']}"
        )
        assert deleted.status_code == 204, deleted.text

        project = client.get(f"/api/v1/projects/{project_id}").json()
        assert project["screenshots"] == []
        assert client.get(entry["file_url"]).status_code == 404
    finally:
        _cleanup(project_id)


def test_upload_rejects_unsupported_type(client: TestClient) -> None:
    project_id = _create_project(client)
    try:
        response = client.post(
            f"/api/v1/projects/{project_id}/screenshots/upload",
            files={"file": ("evil.exe", b"MZ binary", "application/x-msdownload")},
        )
        assert response.status_code == 422, response.text
    finally:
        _cleanup(project_id)


def test_upload_rejects_oversize_file(client: TestClient) -> None:
    project_id = _create_project(client)
    try:
        oversized = b"0" * (20 * 1024 * 1024 + 1)
        response = client.post(
            f"/api/v1/projects/{project_id}/screenshots/upload",
            files={"file": ("big.png", oversized, "image/png")},
        )
        assert response.status_code == 413, response.text
    finally:
        _cleanup(project_id)


def test_upload_rejects_dangerous_svg(client: TestClient) -> None:
    project_id = _create_project(client)
    try:
        response = client.post(
            f"/api/v1/projects/{project_id}/screenshots/upload",
            files={
                "file": (
                    "evil.svg",
                    b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
                    "image/svg+xml",
                )
            },
        )
        assert response.status_code == 422, response.text
        assert "SVG" in response.json()["detail"]
    finally:
        _cleanup(project_id)


def test_upload_accepts_safe_svg(client: TestClient) -> None:
    project_id = _create_project(client)
    try:
        response = client.post(
            f"/api/v1/projects/{project_id}/screenshots/upload",
            files={"file": ("safe.svg", SAFE_SVG, "image/svg+xml")},
        )
        assert response.status_code == 201, response.text
        entry = response.json()
        assert entry["type"] == "image/svg+xml"
        served = client.get(entry["file_url"])
        assert served.status_code == 200
        assert served.content == SAFE_SVG
    finally:
        _cleanup(project_id)


def test_upload_unknown_project_returns_404(client: TestClient) -> None:
    response = client.post(
        f"/api/v1/projects/{uuid.uuid4()}/screenshots/upload",
        files={"file": ("shot.png", PNG_BYTES, "image/png")},
    )
    assert response.status_code == 404, response.text


def test_delete_unknown_screenshot_returns_404(client: TestClient) -> None:
    project_id = _create_project(client)
    try:
        response = client.delete(
            f"/api/v1/projects/{project_id}/screenshots/{uuid.uuid4().hex}"
        )
        assert response.status_code == 404, response.text
    finally:
        _cleanup(project_id)
