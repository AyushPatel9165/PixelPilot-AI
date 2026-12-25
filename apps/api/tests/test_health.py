from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.database import Database
from app.main import create_app


def test_health_reports_api_and_database_status(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "connected",
        "version": "0.1.0",
    }


def test_health_is_also_available_under_api_v1(client: TestClient) -> None:
    response = client.get("/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "connected",
        "version": "0.1.0",
    }


def test_health_reports_database_failure(client: TestClient, database: Database, monkeypatch) -> None:
    monkeypatch.setattr(database, "check_connection", lambda: False)

    response = client.get("/health")

    assert response.status_code == 503
    assert response.json()["status"] == "degraded"
    assert response.json()["database"] == "unavailable"


def test_swagger_and_openapi_are_available(client: TestClient) -> None:
    docs_response = client.get("/docs")
    openapi_response = client.get("/openapi.json")

    assert docs_response.status_code == 200
    assert "swagger-ui" in docs_response.text
    assert openapi_response.status_code == 200
    schema = openapi_response.json()
    assert "/api/v1/projects" in schema["paths"]
    assert "/api/v1/projects/{project_id}" in schema["paths"]
    assert "/health" in schema["paths"]
    create_responses = schema["paths"]["/api/v1/projects"]["post"]["responses"]
    assert {"201", "404", "409", "422", "500"}.issubset(create_responses)
    assert "503" in schema["paths"]["/health"]["get"]["responses"]


def test_cors_allows_only_configured_frontend_origin(database: Database) -> None:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database.database_url,
        cors_origins=["http://localhost:5173"],
        log_level="CRITICAL",
    )
    app = create_app(settings=settings, database=database)
    with TestClient(app) as test_client:
        allowed = test_client.options(
            "/api/v1/projects",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        disallowed = test_client.options(
            "/api/v1/projects",
            headers={
                "Origin": "https://untrusted.example",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )

    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert disallowed.status_code == 400
    assert "access-control-allow-origin" not in disallowed.headers


def test_cors_allows_null_origin_for_figma_plugin(database: Database) -> None:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url=database.database_url,
        cors_origins=["http://localhost:5173", "null"],
        log_level="CRITICAL",
    )
    app = create_app(settings=settings, database=database)
    with TestClient(app) as test_client:
        preflight = test_client.options(
            "/api/v1/projects",
            headers={
                "Origin": "null",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        actual = test_client.get(
            "/health",
            headers={"Origin": "null"},
        )

    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == "null"
    # GET against a route that requires auth/params may 4xx, but CORS header
    # must still be present (preflight-style echo).
    assert "access-control-allow-origin" in actual.headers
    assert actual.headers["access-control-allow-origin"] == "null"
