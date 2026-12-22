from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import Database
from app.main import create_app
from tests.conftest import valid_project_payload


def test_project_crud_and_pagination(client: TestClient) -> None:
    screenshot = {
        "name": "reference.webp",
        "type": "image/webp",
        "size": 45_000,
    }
    created = client.post(
        "/api/v1/projects",
        json=valid_project_payload(screenshots=[screenshot]),
    )

    assert created.status_code == 201
    project = created.json()
    assert project["source_type"] == "website_url"
    assert project["website_url"] == "https://example.test"
    assert project["screenshots"] == [
        {**screenshot, "id": None, "file_url": None}
    ]
    assert project["status"] == "draft"
    assert project["created_at"].endswith("Z") or project["created_at"].endswith("+00:00")
    project_id = project["id"]

    retrieved = client.get(f"/api/v1/projects/{project_id}")
    assert retrieved.status_code == 200
    assert retrieved.json()["id"] == project_id

    updated = client.patch(
        f"/api/v1/projects/{project_id}",
        json={
            "name": "Northstar Workspace",
            "description": "Updated project context.",
            "theme_preference": "dark",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Northstar Workspace"
    assert updated.json()["description"] == "Updated project context."
    assert updated.json()["theme_preference"] == "dark"
    assert updated.json()["updated_at"] >= project["updated_at"]

    second = client.post(
        "/api/v1/projects",
        json=valid_project_payload(name="Northstar Workspace"),
    )
    assert second.status_code == 201
    assert second.json()["id"] != project_id

    listing = client.get("/api/v1/projects", params={"page": 1, "page_size": 1})
    assert listing.status_code == 200
    assert listing.json()["page"] == 1
    assert listing.json()["page_size"] == 1
    assert listing.json()["total"] == 2
    assert listing.json()["pages"] == 2
    assert len(listing.json()["items"]) == 1

    deleted = client.delete(f"/api/v1/projects/{project_id}")
    assert deleted.status_code == 204
    assert deleted.content == b""
    assert client.get(f"/api/v1/projects/{project_id}").status_code == 404


def test_figma_project_is_persisted_and_updated(client: TestClient) -> None:
    response = client.post(
        "/api/v1/projects",
        json=valid_project_payload(
            website_url=None,
            screenshots=[],
            figma_file_url="https://www.figma.com/design/QpXJ0IZmRcMeEEwMex0crd/ayush?node-id=0-1",
        ),
    )

    assert response.status_code == 201
    project = response.json()
    assert project["source_type"] == "figma"
    assert project["figma_file_key"] == "QpXJ0IZmRcMeEEwMex0crd"
    assert project["figma_node_id"] == "0:1"
    assert project["figma_connection_status"] == "pending"

    project_id = project["id"]
    updated = client.patch(
        f"/api/v1/projects/{project_id}",
        json={
            "figma_page_name": "Home",
            "figma_version": "main",
            "figma_connection_status": "connected",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["figma_page_name"] == "Home"
    assert updated.json()["figma_version"] == "main"
    assert updated.json()["figma_connection_status"] == "connected"


def test_invalid_figma_urls_are_rejected(client: TestClient) -> None:
    payloads = [
        valid_project_payload(
            website_url=None,
            screenshots=[],
            figma_file_url="https://example.com/design/QpXJ0IZmRcMeEEwMex0crd/ayush",
        ),
        valid_project_payload(
            website_url=None,
            screenshots=[],
            figma_file_url="https://www.figma.com/design/not-a-valid-key/ayush",
        ),
        valid_project_payload(
            website_url=None,
            screenshots=[],
            figma_file_url="https://www.figma.com/design/QpXJ0IZmRcMeEEwMex0crd/ayush",
            figma_node_id="desktop",
        ),
    ]

    for payload in payloads:
        response = client.post("/api/v1/projects", json=payload)
        assert response.status_code == 422


def test_screenshot_only_project_is_persisted(client: TestClient) -> None:
    screenshot = {"name": "capture.png", "type": "image/png", "size": 2048}
    response = client.post(
        "/api/v1/projects",
        json=valid_project_payload(website_url=None, screenshots=[screenshot]),
    )

    assert response.status_code == 201
    assert response.json()["source_type"] == "screenshot"
    assert response.json()["website_url"] is None
    assert response.json()["screenshots"] == [
        {**screenshot, "id": None, "file_url": None}
    ]


def test_patch_rejects_removing_last_source(client: TestClient) -> None:
    created = client.post(
        "/api/v1/projects",
        json=valid_project_payload(website_url=None, screenshots=[
            {"name": "capture.png", "type": "image/png", "size": 2048},
        ]),
    )
    project_id = created.json()["id"]

    response = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"screenshots": []},
    )

    assert response.status_code == 422
    assert response.json()["detail"] == "Updated project data is invalid."
    assert client.get(f"/api/v1/projects/{project_id}").json()["screenshots"]


@pytest.mark.parametrize(
    "payload",
    [
        {
            "name": "No source",
            "target_devices": ["desktop"],
            "theme_preference": "light",
            "design_fidelity": "close-reference",
        },
        valid_project_payload(website_url="ftp://example.test"),
        valid_project_payload(target_devices=["desktop", "desktop"]),
        valid_project_payload(
            screenshots=[{"name": "bad.gif", "type": "image/gif", "size": 12}],
        ),
        valid_project_payload(
            screenshots=[{
                "name": "oversize.png",
                "type": "image/png",
                "size": 20 * 1024 * 1024 + 1,
            }],
        ),
        valid_project_payload(name="   "),
        valid_project_payload(name="x" * 81),
    ],
)
def test_invalid_project_payload_returns_422(
    client: TestClient,
    payload: dict[str, object],
) -> None:
    response = client.post("/api/v1/projects", json=payload)

    assert response.status_code == 422
    assert response.json()["detail"] == "Request validation failed."
    assert response.json()["errors"]


def test_invalid_uuid_and_missing_project_return_422_and_404(client: TestClient) -> None:
    invalid_uuid = client.get("/api/v1/projects/not-a-uuid")
    missing_project = client.get(f"/api/v1/projects/{uuid4()}")

    assert invalid_uuid.status_code == 422
    assert missing_project.status_code == 404
    assert missing_project.json() == {"detail": "Project not found."}


def test_project_survives_application_restart(tmp_path) -> None:
    database_url = f"sqlite:///{(tmp_path / 'persistent-pixelpilot.db').as_posix()}"
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database_url,
        cors_origins=[],
        log_level="CRITICAL",
    )
    first_database = Database(database_url)
    first_app = create_app(settings=settings, database=first_database)
    with TestClient(first_app) as first_client:
        created = first_client.post(
            "/api/v1/projects",
            json=valid_project_payload(
                figma_file_url="https://www.figma.com/design/QpXJ0IZmRcMeEEwMex0crd/ayush?node-id=0-1",
            ),
        )
        assert created.status_code == 201
        project_id = created.json()["id"]

    second_database = Database(database_url)
    second_app = create_app(settings=settings, database=second_database)
    with TestClient(second_app) as second_client:
        persisted = second_client.get(f"/api/v1/projects/{project_id}")
        assert persisted.status_code == 200
        assert persisted.json()["name"] == "Northstar Finance"


def test_delete_project_removes_generated_files(client: TestClient) -> None:
    """Deleting a project must remove its generated build + screenshots.

    Regression: data/generated grew to17 GB because deleted projects
    left their ~90 MB build directories behind (disk-exhaustion incident).
    """
    from pathlib import Path

    created = client.post("/api/v1/projects", json=valid_project_payload())
    assert created.status_code == 201
    project_id = created.json()["id"]

    base = Path(__file__).resolve().parents[1] / "data"
    generated = base / "generated" / project_id
    screenshots = base / "screenshots" / project_id
    generated.mkdir(parents=True, exist_ok=True)
    (generated / "index.html").write_text("<html></html>", encoding="utf-8")
    screenshots.mkdir(parents=True, exist_ok=True)
    (screenshots / "ref.png").write_bytes(b"\x89PNG\r\n")

    deleted = client.delete(f"/api/v1/projects/{project_id}")
    assert deleted.status_code == 204
    assert not generated.exists(), "generated build dir must be removed"
    assert not screenshots.exists(), "screenshot dir must be removed"
    assert client.get(f"/api/v1/projects/{project_id}").status_code == 404
