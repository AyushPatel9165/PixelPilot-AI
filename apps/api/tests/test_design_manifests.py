from copy import deepcopy
import sqlite3
import threading
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import Database
from app.main import create_app
from tests.conftest import valid_project_payload


def observed_provenance(state: str = "importer_provided") -> dict[str, object]:
    return {
        "state": state,
        "confidence": 1.0,
        "source_field": "test_import",
    }


def valid_manifest() -> dict[str, object]:
    return {
        "schema_version": "1.0",
        "source": {
            "kind": "json_export",
            "source_id": "test-export-001",
            "name": "Test Design",
            "source_url": None,
            "provider": "pixelpilot-test",
            "native_metadata": {},
            "provenance": observed_provenance(),
        },
        "project_id": None,
        "extraction": {
            "status": "completed",
            "extracted_at": None,
            "tool": "json_import",
            "partial": False,
            "read_calls_used": 0,
            "missing_fields": [],
            "warnings": [],
        },
        "pages": [
            {
                "id": "page-1",
                "name": "Page 1",
                "node_type": "PAGE",
                "visible": True,
                "frame_ids": ["frame-1"],
                "provenance": observed_provenance(),
            }
        ],
        "nodes": [
            {
                "id": "frame-1",
                "parent_id": None,
                "page_id": "page-1",
                "name": "Frame",
                "node_type": "FRAME",
                "visible": True,
                "bounds": {
                    "x": 0,
                    "y": 0,
                    "width": 1440,
                    "height": 900,
                    "rotation": None,
                    "opacity": 1,
                    "provenance": observed_provenance(),
                },
                "layout": {
                    "mode": "VERTICAL",
                    "wrap": False,
                    "gap": 16,
                    "item_spacing": None,
                    "padding": {
                        "top": 24,
                        "right": 24,
                        "bottom": 24,
                        "left": 24,
                    },
                    "primary_alignment": "MIN",
                    "counter_alignment": "MIN",
                    "provenance": observed_provenance(),
                },
                "constraints": None,
                "fills": [],
                "strokes": [],
                "effects": [],
                "typography": None,
                "component": None,
                "children": [],
                "asset_ids": [],
                "interactions": [],
                "motion": [],
                "responsive": None,
                "provenance": observed_provenance(),
            }
        ],
        "components": [],
        "styles": {
            "colors": [],
            "typography": [],
            "effects": [],
            "grids": [],
            "variables": [],
        },
        "assets": [],
        "warnings": [],
        "missing_fields": [],
    }


def create_project(client: TestClient) -> str:
    response = client.post("/api/v1/projects", json=valid_project_payload())
    assert response.status_code == 201
    return response.json()["id"]


def test_valid_manifest_import_retrieve_validate_and_list(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()

    imported = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert imported.status_code == 201
    imported_body = imported.json()
    assert imported_body["duplicate"] is False
    assert imported_body["version"] == 1
    assert imported_body["project_id"] == project_id
    assert imported_body["manifest"]["source"]["source_id"] == "test-export-001"

    manifest_id = imported_body["id"]
    retrieved = client.get(
        f"/api/v1/projects/{project_id}/manifests/{manifest_id}"
    )
    assert retrieved.status_code == 200
    assert retrieved.json()["manifest"]["nodes"][0]["bounds"]["width"] == 1440

    latest = client.get(f"/api/v1/projects/{project_id}/manifests/latest")
    assert latest.status_code == 200
    assert latest.json()["id"] == manifest_id

    listing = client.get(f"/api/v1/projects/{project_id}/manifests")
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["version"] == 1

    validated = client.post(
        f"/api/v1/projects/{project_id}/manifests/validate",
        json=manifest,
    )
    assert validated.status_code == 200


def test_duplicate_import_does_not_create_new_version(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()

    first = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    second = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )

    assert first.status_code == 201
    assert second.status_code == 200
    assert second.json()["duplicate"] is True
    assert second.json()["id"] == first.json()["id"]
    assert second.json()["version"] == 1

    listing = client.get(f"/api/v1/projects/{project_id}/manifests")
    assert listing.json()["total"] == 1


def test_multiple_manifest_versions(client: TestClient) -> None:
    project_id = create_project(client)
    first_manifest = valid_manifest()
    second_manifest = deepcopy(first_manifest)
    second_manifest["source"] = deepcopy(first_manifest["source"])
    second_manifest["source"]["source_id"] = "test-export-002"

    first = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=first_manifest,
    )
    second = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=second_manifest,
    )
    listing = client.get(f"/api/v1/projects/{project_id}/manifests")

    assert first.status_code == 201
    assert second.status_code == 201
    assert first.json()["version"] == 1
    assert second.json()["version"] == 2
    assert listing.json()["total"] == 2
    assert listing.json()["items"][0]["version"] == 2


@pytest.mark.parametrize(
    "mutate",
    [
        lambda manifest: manifest.update(schema_version="2.0"),
        lambda manifest: manifest["source"].pop("source_id"),
        lambda manifest: manifest.update(project_id=str(uuid4())),
    ],
)
def test_invalid_schema_or_source_metadata_is_rejected(
    client: TestClient,
    mutate,
) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    mutate(manifest)

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_invalid_json_is_rejected(client: TestClient) -> None:
    project_id = create_project(client)
    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        content="{invalid",
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422


@pytest.mark.parametrize("invalid_shape", ["unknown_parent", "unknown_page", "duplicate"])
def test_invalid_node_references_and_duplicate_ids_are_rejected(
    client: TestClient,
    invalid_shape: str,
) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()

    if invalid_shape == "unknown_parent":
        manifest["nodes"][0]["parent_id"] = "missing-node"
    elif invalid_shape == "unknown_page":
        manifest["nodes"][0]["page_id"] = "missing-page"
    else:
        manifest["nodes"].append(deepcopy(manifest["nodes"][0]))

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_parent_child_cycle_is_rejected(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["nodes"][0]["parent_id"] = "frame-1"

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_missing_optional_design_properties_are_allowed(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["nodes"][0].pop("layout")
    manifest["nodes"][0].pop("bounds")
    manifest["missing_fields"] = ["layout", "bounds"]

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 201
    assert response.json()["manifest"]["missing_fields"] == ["layout", "bounds"]


def test_provenance_is_preserved(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    unavailable = {
        "state": "unavailable",
        "confidence": None,
        "source_field": "layout",
        "reason": "Not provided by import source",
    }
    manifest["nodes"][0]["constraints"] = {
        "horizontal": None,
        "vertical": None,
        "provenance": unavailable,
    }

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 201
    constraints = response.json()["manifest"]["nodes"][0]["constraints"]
    assert constraints["provenance"]["state"] == "unavailable"
    assert constraints["provenance"]["reason"] == "Not provided by import source"


def test_nonexistent_project_is_rejected(client: TestClient) -> None:
    manifest = valid_manifest()
    response = client.post(
        f"/api/v1/projects/{uuid4()}/manifests",
        json=manifest,
    )
    assert response.status_code == 404


def test_unknown_manifest_id_is_rejected(client: TestClient) -> None:
    project_id = create_project(client)
    response = client.get(
        f"/api/v1/projects/{project_id}/manifests/{uuid4()}",
    )
    assert response.status_code == 404


def test_legacy_project_database_still_initializes_manifest_table(tmp_path) -> None:
    database_url = f"sqlite:///{(tmp_path / 'legacy-pixelpilot.db').as_posix()}"
    connection = sqlite3.connect(tmp_path / "legacy-pixelpilot.db")
    connection.execute(
        """
        CREATE TABLE projects (
            id CHAR(32) PRIMARY KEY,
            name VARCHAR(80) NOT NULL,
            description VARCHAR(500) NOT NULL,
            source_type VARCHAR(20) NOT NULL,
            source_url VARCHAR(2048),
            screenshot_metadata JSON NOT NULL,
            selected_devices JSON NOT NULL,
            preferred_theme VARCHAR(10) NOT NULL,
            fidelity_preference VARCHAR(32) NOT NULL,
            status VARCHAR(16) NOT NULL DEFAULT 'draft',
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL
        )
        """
    )
    connection.execute(
        """
        INSERT INTO projects (
            id, name, description, source_type, source_url,
            screenshot_metadata, selected_devices, preferred_theme,
            fidelity_preference, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "00000000000000000000000000000000",
            "Legacy",
            "Preserved",
            "website_url",
            "https://example.test",
            "[]",
            '["desktop"]',
            "light",
            "close-reference",
            "draft",
            "2026-01-01 00:00:00",
            "2026-01-01 00:00:00",
        ),
    )
    connection.commit()
    connection.close()

    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database_url,
        cors_origins=[],
        log_level="CRITICAL",
    )
    database = Database(database_url)
    app = create_app(settings=settings, database=database)
    with TestClient(app) as legacy_client:
        response = legacy_client.get("/api/v1/projects")
        assert response.status_code == 200

    connection = sqlite3.connect(tmp_path / "legacy-pixelpilot.db")
    manifest_table = connection.execute(
        "SELECT 1 FROM sqlite_master "
        "WHERE type = 'table' AND name = 'design_manifests'"
    ).fetchone()
    legacy_row = connection.execute(
        "SELECT name, description, source_type FROM projects"
    ).fetchone()
    connection.close()

    assert manifest_table == (1,)
    assert legacy_row == ("Legacy", "Preserved", "website_url")


def test_project_delete_cascades_manifest_rows(client: TestClient) -> None:
    project_id = create_project(client)
    imported = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=valid_manifest(),
    )
    assert imported.status_code == 201

    deleted = client.delete(f"/api/v1/projects/{project_id}")
    assert deleted.status_code == 204

    import sqlite3
    database_path = client.app.state.database.database_url
    # The TestClient database is SQLite in these tests. Verify the persisted row is gone.
    assert database_path.startswith("sqlite:///")
    from sqlalchemy.engine import make_url

    url = make_url(database_path)
    connection = sqlite3.connect(url.database)
    remaining = connection.execute(
        "SELECT count(*) FROM design_manifests"
    ).fetchone()[0]
    connection.close()
    assert remaining == 0


@pytest.mark.parametrize(
    "local_reference",
    [
        "/tmp/secret",
        "C:\\\\tmp\\\\secret",
        "../secret",
        "..\\\\secret",
        "%2e%2e/secret",
        "assets/https://example.test/secret",
        "assets\\..\\secret",
    ],
)
def test_asset_local_references_reject_unsafe_paths(
    client: TestClient,
    local_reference: str,
) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["assets"] = [{
        "id": "asset-1",
        "node_id": None,
        "kind": "image",
        "format": "png",
        "source": "external",
        "source_url": None,
        "local_reference": local_reference,
        "width": None,
        "height": None,
        "sha256": None,
        "provenance": observed_provenance(),
    }]

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_asset_and_source_urls_reject_credentials_and_sensitive_query(
    client: TestClient,
) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["source"]["source_url"] = (
        "https://example.test/design?access_token=secret"
    )

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_sensitive_native_metadata_is_rejected(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["source"]["native_metadata"] = {
        "authorization": "Bearer not-a-real-token",
    }

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_infinite_and_nan_numeric_values_are_rejected(client: TestClient) -> None:
    project_id = create_project(client)
    manifest_json = __import__("json").dumps(valid_manifest())
    manifest_json = manifest_json.replace(
        '"width": 1440',
        '"width": 1e999',
    )
    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        content=manifest_json,
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 422


def test_request_and_resource_limits_reject_large_payloads(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["missing_fields"] = ["x" * (3 * 1024 * 1024)]

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 413


def test_unknown_component_and_style_references_are_rejected(client: TestClient) -> None:
    project_id = create_project(client)

    unknown_component = valid_manifest()
    unknown_component["nodes"][0]["component"] = {
        "main_component_id": "missing-component",
        "instance_id": None,
        "variant_properties": {},
        "properties": {},
        "provenance": observed_provenance(),
    }
    component_response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=unknown_component,
    )
    assert component_response.status_code == 422

    unknown_style = valid_manifest()
    unknown_style["nodes"][0]["fills"] = [{
        "kind": "SOLID",
        "value": "#000000",
        "opacity": 1,
        "visible": True,
        "style_id": "missing-style",
        "provenance": observed_provenance(),
    }]
    style_response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=unknown_style,
    )
    assert style_response.status_code == 422


def test_duplicate_component_variant_ids_are_rejected(client: TestClient) -> None:
    project_id = create_project(client)
    manifest = valid_manifest()
    manifest["components"] = [
        {
            "id": "component-1",
            "name": "Button",
            "component_set_id": None,
            "variants": [
                {
                    "id": "variant-1",
                    "name": "Default",
                    "properties": {"State": "Default"},
                    "provenance": observed_provenance(),
                },
                {
                    "id": "variant-1",
                    "name": "Duplicate",
                    "properties": {"State": "Hover"},
                    "provenance": observed_provenance(),
                },
            ],
            "code_connect": None,
            "provenance": observed_provenance(),
        }
    ]

    response = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=manifest,
    )
    assert response.status_code == 422


def test_identical_concurrent_import_is_idempotent(database: Database) -> None:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database.database_url,
        cors_origins=[],
        log_level="CRITICAL",
    )
    app = create_app(settings=settings, database=database)
    with TestClient(app) as client:
        project_id = create_project(client)
        manifest = valid_manifest()
        barrier = threading.Barrier(2)
        statuses: list[int] = []

        def import_worker() -> None:
            barrier.wait()
            response = client.post(
                f"/api/v1/projects/{project_id}/manifests",
                json=manifest,
            )
            statuses.append(response.status_code)

        threads = [
            threading.Thread(target=import_worker),
            threading.Thread(target=import_worker),
        ]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()

        assert sorted(statuses) == [200, 201]
        listing = client.get(
            f"/api/v1/projects/{project_id}/manifests"
        )
        assert listing.json()["total"] == 1
