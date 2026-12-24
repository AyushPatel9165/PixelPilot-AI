"""API tests for Figma connection & file verification (Screen 5 groundwork)."""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import Database
from app.main import create_app
from app.services import figma_service
from tests.conftest import valid_project_payload


@pytest.fixture
def token_client(database: Database) -> Iterator[TestClient]:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database.database_url,
        cors_origins=[],
        log_level="CRITICAL",
        figma_api_token="figd_test_token",
    )
    app = create_app(settings=settings, database=database)
    with TestClient(app) as test_client:
        yield test_client


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_connection_reports_not_configured(client: TestClient):
    response = client.get("/api/v1/figma/connection")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["configured"] is False
    assert body["handle"] is None


def test_connection_returns_handle_when_configured(
    token_client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.setattr(
        figma_service,
        "get_connection",
        lambda token: {"handle": "ayush", "email": "ayush@example.com", "id": "1"},
    )
    response = token_client.get("/api/v1/figma/connection")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["configured"] is True
    assert body["handle"] == "ayush"
    # The token itself must never be echoed back.
    assert "figd_test_token" not in response.text


def test_verify_requires_token(client: TestClient):
    project_id = _create_project(
        client,
        figma_file_url="https://www.figma.com/design/AbC123XyZ0123456789abcd/Test",
    )
    response = client.post(f"/api/v1/projects/{project_id}/figma/verify")
    assert response.status_code == 409, response.text
    assert "FIGMA_API_TOKEN" in response.json()["detail"]


def test_verify_requires_linked_file(token_client: TestClient):
    project_id = _create_project(token_client)
    response = token_client.post(
        f"/api/v1/projects/{project_id}/figma/verify"
    )
    assert response.status_code == 409, response.text
    assert "Figma file" in response.json()["detail"]


def test_verify_updates_project_metadata(
    token_client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    project_id = _create_project(
        token_client,
        figma_file_url="https://www.figma.com/design/AbC123XyZ0123456789abcd/Test-File",
    )
    # File key derived from the URL on save.
    stored = token_client.get(f"/api/v1/projects/{project_id}").json()
    assert stored["figma_file_key"] == "AbC123XyZ0123456789abcd"

    monkeypatch.setattr(
        figma_service,
        "get_file_metadata",
        lambda token, key: {
            "name": "Test-File",
            "last_modified": "2026-12-21T10:00:00.000Z",
            "version": "424242",
            "thumbnail_url": "https://figma.thumb/x.png",
            "role": "owner",
        },
    )
    response = token_client.post(
        f"/api/v1/projects/{project_id}/figma/verify"
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["file_key"] == "AbC123XyZ0123456789abcd"
    assert body["file_name"] == "Test-File"
    assert body["version"] == "424242"
    assert body["role"] == "owner"

    stored = token_client.get(f"/api/v1/projects/{project_id}").json()
    assert stored["figma_version"] == "424242"
    assert stored["figma_connection_status"] == "connected"


def test_figma_api_error_returns_502(
    token_client: TestClient, monkeypatch: pytest.MonkeyPatch
):
    def boom(token: str):
        raise figma_service.FigmaApiError("Figma rejected the token (403).", 403)

    monkeypatch.setattr(figma_service, "get_connection", boom)
    response = token_client.get("/api/v1/figma/connection")
    assert response.status_code == 502, response.text
    assert "403" in response.json()["detail"]


def test_extract_file_key_variants():
    assert (
        figma_service.extract_file_key(
            "https://www.figma.com/design/XYZ987/My-File?node-id=1-2"
        )
        == "XYZ987"
    )
    assert (
        figma_service.extract_file_key("https://www.figma.com/file/ABC111/x")
        == "ABC111"
    )
    assert figma_service.extract_file_key("https://example.com/nope") is None


# ── Plugin auto-render bridge (feed) ────────────────────────────────


def test_bridge_feed_empty_before_any_manifest(client: TestClient):
    response = client.get("/api/v1/figma/bridge/feed")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["has_update"] is False
    assert body["key"] is None
    assert body["payload"] is None


def test_bridge_feed_withheld_until_validation_passes(
    client: TestClient,
):
    """Manifest alone is not enough — the delivery checklist must pass.

    A freshly imported manifest has no completed analysis/QA yet, so the
    real validation report fails and the feed must not hand a payload to
    the plugin (Figma only receives validated output).
    """
    from tests.test_design_manifests import create_project, valid_manifest

    project_id = create_project(client)
    imported = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=valid_manifest(),
    )
    assert imported.status_code == 201, imported.text

    feed = client.get("/api/v1/figma/bridge/feed")
    assert feed.status_code == 200, feed.text
    body = feed.json()
    assert body["validation"] == "failed", body
    assert body["has_update"] is False, "unvalidated project must be gated"
    assert body["payload"] is None, "no payload before validation passes"
    assert body["key"] == f"{project_id}:1"

    # Gating wins even when the plugin's `since` is stale.
    stale = client.get(
        "/api/v1/figma/bridge/feed?since=00000000-0000-0000-0000-000000000000:9"
    )
    assert stale.json()["has_update"] is False
    assert stale.json()["payload"] is None


def test_bridge_feed_serves_validated_payload_and_tracks_since(
    client: TestClient,
    monkeypatch,
):
    """Once validation is green, the feed serves + `since` dedupes."""
    from tests.test_design_manifests import create_project, valid_manifest

    monkeypatch.setattr(
        "app.services.design_validation.build_design_validation",
        lambda session, project_id: {"status": "passed", "checks": []},
    )

    project_id = create_project(client)
    imported = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=valid_manifest(),
    )
    assert imported.status_code == 201, imported.text

    # First poll (no `since`) → update available with a stable key.
    feed = client.get("/api/v1/figma/bridge/feed")
    assert feed.status_code == 200, feed.text
    body = feed.json()
    expected_key = f"{project_id}:1"
    assert body["validation"] == "passed"
    assert body["has_update"] is True
    assert body["key"] == expected_key
    assert body["project_id"] == project_id
    assert body["project_name"]
    payload = body["payload"]
    assert payload["schema"] == "pixelpilot.figma-payload/1"
    assert payload["manifest_version"] == 1
    assert payload["frames"], "feed must carry renderable frames"

    # Plugin acks by echoing the key → no update until something changes.
    again = client.get(
        f"/api/v1/figma/bridge/feed?since={expected_key}"
    )
    assert again.status_code == 200, again.text
    assert again.json()["has_update"] is False
    assert again.json()["key"] == expected_key

    # A different (stale) key means the plugin is behind → update again.
    stale = client.get(
        "/api/v1/figma/bridge/feed?since=00000000-0000-0000-0000-000000000000:9"
    )
    assert stale.json()["has_update"] is True


# ── Analysis ↔ manifest pairing (coherent payload) ──────────────────


def _run_fixture_analysis(client: TestClient, project_id: str) -> None:
    import time

    submitted = client.post(
        f"/api/v1/projects/{project_id}/analyses",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    analysis_id = submitted.json()["id"]
    deadline = time.time() + 15.0
    while time.time() < deadline:
        current = client.get(
            f"/api/v1/projects/{project_id}/analyses/{analysis_id}"
        )
        assert current.status_code == 200, current.text
        status = current.json()["status"]
        if status == "completed":
            return
        assert status != "failed", current.text
        time.sleep(0.2)
    raise AssertionError("fixture analysis did not complete in time")


def test_payload_pairs_analysis_that_preceded_the_manifest(client: TestClient):
    """Analysis first, manifest second → payload carries that analysis."""
    from tests.test_design_manifests import create_project, valid_manifest

    project_id = create_project(client)
    _run_fixture_analysis(client, project_id)
    imported = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=valid_manifest(),
    )
    assert imported.status_code == 201, imported.text

    payload = client.get(
        f"/api/v1/projects/{project_id}/figma/payload"
    ).json()
    assert payload["buttons"], "analysis buttons must flow into the payload"

    report = client.get(
        f"/api/v1/projects/{project_id}/design-validation"
    ).json()
    by_id = {c["id"]: c for c in report["checks"]}
    assert (
        by_id["design_matches_latest_analysis"]["status"] == "passed"
    ), by_id.get("design_matches_latest_analysis")


def test_payload_excludes_analysis_newer_than_manifest(client: TestClient):
    """A re-analysis AFTER the manifest must not mix into its payload.

    Regression: 'Stripe Test' re-ran analysis after a fixture manifest and
    the payload combined Stripe buttons with Northstar fixture frames.
    """
    from tests.test_design_manifests import create_project, valid_manifest

    project_id = create_project(client)
    imported = client.post(
        f"/api/v1/projects/{project_id}/manifests",
        json=valid_manifest(),
    )
    assert imported.status_code == 201, imported.text
    _run_fixture_analysis(client, project_id)  # newer than the manifest

    payload = client.get(
        f"/api/v1/projects/{project_id}/figma/payload"
    ).json()
    assert payload["buttons"] == [], (
        "analysis newer than the manifest must not leak into the payload"
    )

    report = client.get(
        f"/api/v1/projects/{project_id}/design-validation"
    ).json()
    by_id = {c["id"]: c for c in report["checks"]}
    freshness = by_id.get("design_matches_latest_analysis")
    assert freshness is not None and freshness["status"] == "warning", freshness


def test_figma_connection_status_fields(client: TestClient, token_client: TestClient, monkeypatch):
    missing = client.get("/api/v1/figma/connection").json()
    assert missing["status"] == "not_configured"
    assert missing["configured"] is False

    monkeypatch.setattr(
        figma_service,
        "get_connection",
        lambda token: {"handle": "designer", "email": "d@example.test", "id": "1"},
    )
    connected = token_client.get("/api/v1/figma/connection").json()
    assert connected["status"] == "connected"
    assert connected["configured"] is True
    assert "figd_test_token" not in str(connected)


def test_figma_service_rejects_401_and_invalid_file_key(monkeypatch):
    import httpx

    def fake_get(url, **kwargs):
        return httpx.Response(401, request=httpx.Request("GET", url))

    monkeypatch.setattr(figma_service.httpx, "get", fake_get)
    with pytest.raises(figma_service.FigmaApiError) as exc_info:
        figma_service.get_connection("figd_bad")
    assert exc_info.value.status_code == 401
    assert "figd_bad" not in str(exc_info.value)

    with pytest.raises(figma_service.FigmaApiError) as key_err:
        figma_service.get_file_metadata("figd_bad", "../../etc/passwd")
    assert key_err.value.status_code == 400


def test_figma_generation_report_roundtrip(client: TestClient, monkeypatch, tmp_path):
    from app.api.routes import figma as figma_routes

    monkeypatch.setattr(figma_routes, "FIGMA_REPORT_DIR", tmp_path)
    unknown = client.get("/api/v1/projects/00000000-0000-4000-8000-000000000000/figma/report")
    assert unknown.status_code == 404

    project_id = _create_project(client)
    before = client.get(f"/api/v1/projects/{project_id}/figma/report")
    assert before.status_code == 200
    assert before.json() is None

    payload = {
        "status": "completed",
        "manifest_version": 2,
        "file_name": "Destination File",
        "page_name": "PixelPilot — Northstar (v2)",
        "page_id": "10:1",
        "frames_created": [
            {"name": "Home", "width": 1440, "height": 900, "node_id": "10:2", "sections_created": 3, "auto_layout_applied": True},
            {"name": "Home · Tablet", "width": 768, "height": 1100, "node_id": "10:3", "sections_created": 3, "auto_layout_applied": True},
            {"name": "Home · Mobile", "width": 390, "height": 1500, "node_id": "10:4", "sections_created": 3, "auto_layout_applied": True},
        ],
        "sections_created": 9,
        "components_created": 2,
        "instances_created": 6,
        "nodes_created": 42,
        "auto_layout_status": "applied",
        "duration_ms": 412,
        "failed_operations": [],
        "skipped_operations": [],
        "warnings": [],
        "error_message": None,
    }
    saved = client.post(f"/api/v1/projects/{project_id}/figma/report", json=payload)
    assert saved.status_code == 201, saved.text
    body = saved.json()
    assert body["project_id"] == project_id
    assert body["source"] == "figma_desktop_plugin"
    assert len(body["frames_created"]) == 3
    assert body["duration_ms"] == 412

    fetched = client.get(f"/api/v1/projects/{project_id}/figma/report")
    assert fetched.status_code == 200
    assert fetched.json()["page_name"] == "PixelPilot — Northstar (v2)"

    # Invalid report status rejected cleanly.
    bad = client.post(f"/api/v1/projects/{project_id}/figma/report", json={"status": "fake"})
    assert bad.status_code == 422

