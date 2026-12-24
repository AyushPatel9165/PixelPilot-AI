"""Regression tests for AI Agent pipeline consistency, typography honesty, and delivery gating."""

from __future__ import annotations

import asyncio
import hashlib
import json
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db.base import Base
from app.db.database import Database, utc_now
from app.models.analysis import Analysis
from app.models.design_manifest import DesignManifest
from app.models.generation import GenerationRun
from app.models.pipeline import PipelineRun
from app.models.project import Project
from app.models.qa import QARun
from app.services import (
    design_system_service,
    design_validation,
    figma_payload_service,
    website_analyzer,
)
from app.services.pipeline_runner import PipelineRunner


@pytest.fixture(autouse=True)
def _init_schema(database: Database) -> None:
    Base.metadata.create_all(database.engine)


def _make_project(
    session,
    *,
    source_url: str = "https://github.com/AyushPatel9165",
    name: str = "GitHub — AyushPatel9165",
) -> Project:
    project = Project(
        id=uuid.uuid4(),
        name=name,
        description="",
        source_type="website_url",
        source_url=source_url,
        selected_devices=["desktop", "tablet", "mobile"],
        preferred_theme="light",
        fidelity_preference="close-reference",
        status="draft",
    )
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


def _make_analysis(
    session,
    project_id: uuid.UUID,
    *,
    font_families: list[str] | None = None,
    font_sizes: list[float] | None = None,
    colors: list[dict] | None = None,
    created_at: datetime | None = None,
) -> Analysis:
    def _obs(val, prov="observed"):
        return {"provenance": prov, "value": val}

    result = {
        "sections": _obs([
            {"heading": _obs("Hero"), "body": _obs("Profile content")},
        ]),
        "colors": _obs(
            colors
            if colors is not None
            else [
                {"value": _obs("#ffffff"), "css_property": _obs("background-color"), "usage_count": _obs(10)},
                {"value": _obs("#1f2328"), "css_property": _obs("color"), "usage_count": _obs(8)},
                {"value": _obs("#0969da"), "css_property": _obs("color"), "usage_count": _obs(4)},
                {
                    "value": _obs("rgba(0, 0, 0, 0)"),
                    "css_property": _obs("background-color"),
                    "usage_count": _obs(2),
                    "is_transparent": True,
                    "normalized_value": "rgba(0, 0, 0, 0)",
                },
            ]
        ),
        "typography": _obs(
            {
                "font_families": _obs(font_families or [], "observed" if font_families else "unavailable"),
                "font_sizes_px": _obs(font_sizes or [], "observed" if font_sizes else "unavailable"),
                "font_weights": _obs([400]),
                "line_heights_px": _obs([24.0]),
            },
            "observed" if (font_families or font_sizes) else "unavailable",
        ),
        "controls": {
            "buttons": _obs([{"label": _obs("Follow")}]),
        },
        "breakpoints": _obs([], "unavailable"),
    }
    row = Analysis(
        id=uuid.uuid4(),
        project_id=project_id,
        mode="restricted_live",
        status="completed",
        result=result,
        created_at=created_at or utc_now(),
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def _make_manifest(
    session,
    project_id: uuid.UUID,
    analysis: Analysis,
    *,
    version: int = 1,
    created_at: datetime | None = None,
) -> DesignManifest:
    project = session.get(Project, project_id)
    schema_obj = design_system_service.build_manifest(project, analysis)
    payload = schema_obj.model_dump(mode="json")
    content_hash = hashlib.sha256(
        json.dumps(payload, sort_keys=True).encode("utf-8")
    ).hexdigest()
    row = DesignManifest(
        id=uuid.uuid4(),
        project_id=project_id,
        version=version,
        content_hash=content_hash,
        source_kind="website",
        source_id=str(analysis.id),
        status="partial",
        manifest_payload=payload,
        created_at=created_at or utc_now(),
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def _make_generation(
    session,
    project_id: uuid.UUID,
    *,
    manifest_version: int = 1,
    file_count: int = 16,
) -> GenerationRun:
    row = GenerationRun(
        id=uuid.uuid4(),
        project_id=project_id,
        manifest_version=manifest_version,
        status="completed",
        file_count=file_count,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def _make_qa(
    session,
    project_id: uuid.UUID,
    generation_id: uuid.UUID,
    *,
    passed: int = 10,
    failed: int = 0,
    skipped: int = 3,
) -> QARun:
    checks = (
        [{"id": f"p{i}", "status": "passed"} for i in range(passed)]
        + [{"id": f"f{i}", "status": "failed"} for i in range(failed)]
        + [{"id": f"s{i}", "status": "skipped"} for i in range(skipped)]
    )
    row = QARun(
        id=uuid.uuid4(),
        project_id=project_id,
        generation_run_id=generation_id,
        status="completed",
        checks=checks,
        fixes_applied=[],
        passed_count=passed,
        failed_count=failed,
        skipped_count=skipped,
    )
    session.add(row)
    session.commit()
    session.refresh(row)
    return row


def test_missing_typography_never_fabricates_inter(database: Database):
    """Regression: manifest with no typography must NOT produce font='Inter' in Figma payload."""
    with database.session_factory() as session:
        project = _make_project(session)
        analysis = _make_analysis(session, project.id, font_families=[], font_sizes=[])
        manifest_row = _make_manifest(session, project.id, analysis, version=1)
        manifest = manifest_row.manifest_payload

        # Transparent color must not enter semantic color styles.
        color_values = [c.get("value") for c in manifest["styles"]["colors"]]
        assert "rgba(0, 0, 0, 0)" not in color_values
        assert len(color_values) == 3

        # Missing typography font family must be explicitly disclosed.
        missing = manifest["extraction"]["missing_fields"]
        assert "typography_font_family" in missing
        assert "spacing_scale" in missing
        assert "border_radius" in missing

        payload = figma_payload_service.build_figma_payload(session, project.id)
        assert payload["tokens"]["font"] is None
        assert payload["tokens"]["font_provenance"] == "unavailable"
        assert "typography_font_family" in payload["tokens"]["inferred_fields"]
        assert payload["warnings"], "expected explicit warning when font is missing"

        generation = _make_generation(session, project.id, manifest_version=1)
        _make_qa(session, project.id, generation.id, passed=10, failed=0, skipped=3)

        report = design_validation.build_design_validation(session, project.id)
        by_id = {c["id"]: c for c in report["checks"]}

        assert by_id["typography"]["status"] == "failed"
        assert by_id["payload_tokens"]["status"] == "failed"
        assert "unavailable" in by_id["payload_tokens"]["detail"].lower()
        assert by_id["spacing_disclosure"]["status"] == "warning"
        assert by_id["qa_validation"]["status"] == "passed"
        assert "not counted as passed" in by_id["qa_validation"]["detail"].lower()
        assert report["status"] == "failed"
        assert report["scope"] == "delivery"
        assert report["qa_summary"]["scope"] == "qa"
        assert report["qa_summary"]["passed"] == 10
        assert report["qa_summary"]["skipped"] == 3
        assert report["source_classification"]["source_type"] == "github_profile"


def test_payload_font_mismatch_fails_validation(database: Database):
    """If a payload falsely claims 'Inter' when manifest has no font, validation fails."""
    with database.session_factory() as session:
        project = _make_project(session)
        analysis = _make_analysis(session, project.id, font_families=[], font_sizes=[])
        _make_manifest(session, project.id, analysis, version=1)

        fake_payload = {
            "schema": "pixelpilot.figma-payload/1",
            "manifest_version": 1,
            "tokens": {
                "colors": [
                    {"name": "a", "value": "#ffffff"},
                    {"name": "b", "value": "#000000"},
                    {"name": "c", "value": "#0969da"},
                ],
                "font": "Inter",
                "font_provenance": "observed",
            },
            "frames": [
                {"name": "Desktop", "width": 1440, "sections": [{"name": "Hero", "body": ""}]}
            ],
            "buttons": [{"label": "Follow"}],
        }
        with patch.object(design_validation, "build_figma_payload", return_value=fake_payload):
            report = design_validation.build_design_validation(session, project.id)
        by_id = {c["id"]: c for c in report["checks"]}
        assert by_id["payload_tokens"]["status"] == "failed"
        assert "mismatch" in by_id["payload_tokens"]["detail"].lower()
        assert "Inter" in by_id["payload_tokens"]["detail"]


def test_observed_typography_stays_consistent_manifest_to_payload(database: Database):
    with database.session_factory() as session:
        project = _make_project(session, source_url="https://example.com", name="Example")
        analysis = _make_analysis(
            session, project.id, font_families=["Source Sans 3"], font_sizes=[16.0, 32.0]
        )
        _make_manifest(session, project.id, analysis, version=1)

        payload = figma_payload_service.build_figma_payload(session, project.id)
        assert payload["tokens"]["font"] == "Source Sans 3"
        assert payload["tokens"]["font_provenance"] == "observed"

        report = design_validation.build_design_validation(session, project.id)
        by_id = {c["id"]: c for c in report["checks"]}
        assert by_id["typography"]["status"] == "passed"
        assert by_id["payload_tokens"]["status"] == "passed"
        assert "Source Sans 3" in by_id["payload_tokens"]["detail"]


def test_typography_sizes_without_family_warns_not_passes(database: Database):
    with database.session_factory() as session:
        project = _make_project(session)
        analysis = _make_analysis(session, project.id, font_families=[], font_sizes=[16.0])
        _make_manifest(session, project.id, analysis, version=1)

        report = design_validation.build_design_validation(session, project.id)
        by_id = {c["id"]: c for c in report["checks"]}
        assert by_id["typography"]["status"] == "warning"
        assert by_id["payload_tokens"]["status"] == "failed"


def test_stale_manifest_and_stale_code_generation_warn(database: Database):
    with database.session_factory() as session:
        base = datetime(2026, 12, 1, 12, 0, 0, tzinfo=timezone.utc)
        project = _make_project(session)
        old_analysis = _make_analysis(
            session, project.id, font_families=["Roboto"], font_sizes=[16.0], created_at=base
        )
        manifest_row = _make_manifest(
            session,
            project.id,
            old_analysis,
            version=2,
            created_at=base + timedelta(minutes=1),
        )
        _make_analysis(
            session,
            project.id,
            font_families=["Roboto"],
            font_sizes=[16.0],
            created_at=base + timedelta(minutes=5),
        )
        gen = _make_generation(session, project.id, manifest_version=1)
        _make_qa(session, project.id, gen.id, passed=13, failed=0, skipped=0)

        assert manifest_row.version == 2
        report = design_validation.build_design_validation(session, project.id)
        by_id = {c["id"]: c for c in report["checks"]}
        assert by_id["design_matches_latest_analysis"]["status"] == "warning"
        assert by_id["code_generated"]["status"] == "warning"
        assert "stale manifest v1" in by_id["code_generated"]["detail"].lower()
        assert report["status"] == "completed_with_warnings"


def test_render_validation_markdown_all_statuses():
    report = {
        "project_name": "Demo",
        "generated_at": "2026-12-24T00:00:00+00:00",
        "status": "completed_with_warnings",
        "summary": {
            "passed": 1,
            "warning": 1,
            "failed": 0,
            "skipped": 1,
            "unverified": 1,
            "total": 4,
        },
        "checks": [
            {"label": "A", "status": "passed", "detail": "ok"},
            {"label": "B", "status": "warning", "detail": "warn"},
            {"label": "C", "status": "skipped", "detail": "skip"},
            {"label": "D", "status": "unverified", "detail": "unv"},
        ],
    }
    md = design_validation.render_validation_markdown(report)
    assert "COMPLETED WITH WARNINGS" in md
    assert "1 skipped" in md
    assert "1 unverified" in md
    assert "⏭️ skipped" in md
    assert "❔ unverified" in md


def test_agents_run_classifies_github_profile_without_live_network(client: TestClient):
    fake_run = MagicMock()
    fake_run.id = uuid.uuid4()
    with (
        patch("app.api.routes.agents.is_safe_url", return_value=True),
        patch("app.services.pipeline_runner.PipelineRunner.submit", return_value=fake_run),
    ):
        response = client.post(
            "/api/v1/agents/run",
            json={"reference": "https://github.com/AyushPatel9165"},
        )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["name"] == "GitHub — AyushPatel9165"
    assert body["source_type"] == "github_profile"
    assert body["source_identity"] == "AyushPatel9165"
    assert body["canonical_url"] == "https://github.com/AyushPatel9165"
    assert body["source_note"] and "profile page only" in body["source_note"].lower()


def test_pipeline_runner_fails_when_delivery_validation_fails(database: Database):
    """Even when QA passes 13/13, failed required delivery checks MUST fail the pipeline run."""
    with database.session_factory() as session:
        project = _make_project(session)
        analysis = _make_analysis(session, project.id, font_families=[], font_sizes=[])
        _make_manifest(session, project.id, analysis, version=1)
        gen = _make_generation(session, project.id, manifest_version=1)
        pipeline_run = PipelineRun(
            id=uuid.uuid4(),
            project_id=project.id,
            mode="restricted_live",
            status="queued",
            stage="analysis",
            stages=[],
        )
        session.add(pipeline_run)
        session.commit()
        project_id = project.id
        run_id = pipeline_run.id
        gen_id = gen.id

    fake_analysis_runner = MagicMock()
    fake_analysis_runner.submit.return_value = MagicMock(id=uuid.uuid4())
    fake_analysis_runner.get_status.return_value = {"status": "completed"}
    runner = PipelineRunner(database, fake_analysis_runner)

    def _fake_qa(*_args, **_kwargs):
        checks = [{"id": f"qa-{i}", "status": "passed"} for i in range(13)]
        return checks, [], 0

    with (
        patch(
            "app.services.pipeline_runner.design_system_service.generate_from_analysis",
            return_value=(MagicMock(version=1), False),
        ),
        patch(
            "app.services.pipeline_runner.code_generator.generate_for_project",
            return_value=MagicMock(
                id=gen_id, status="completed", file_count=16, manifest_version=1
            ),
        ),
        patch("app.services.pipeline_runner.execute_qa", side_effect=_fake_qa),
    ):
        runner._execute(run_id, project_id, "restricted_live", None)

    with database.session_factory() as session:
        refreshed = session.get(PipelineRun, run_id)
        assert refreshed is not None
        assert refreshed.status == "failed"
        assert refreshed.error_code == "DeliveryValidationFailed"
        assert "Typography extracted" in (refreshed.error_message or "")
        assert "Payload tokens complete" in (refreshed.error_message or "")


def test_restricted_live_rate_limit_and_github_403_errors():
    """Verify HTTP 429 and GitHub 403 produce actionable ValueError messages."""
    for status_code, url, needle in (
        (429, "https://github.com/AyushPatel9165", "rate limit"),
        (403, "https://github.com/AyushPatel9165", "github"),
    ):
        fake_response = httpx.Response(status_code, request=httpx.Request("GET", url))
        fake_client = AsyncMock()
        fake_client.get = AsyncMock(return_value=fake_response)
        fake_cm = AsyncMock()
        fake_cm.__aenter__ = AsyncMock(return_value=fake_client)
        fake_cm.__aexit__ = AsyncMock(return_value=False)

        with (
            patch.object(website_analyzer, "is_safe_url", return_value=True),
            patch.object(website_analyzer.httpx, "AsyncClient", return_value=fake_cm),
        ):
            try:
                asyncio.run(website_analyzer.WebsiteAnalyzer.analyze_url(url))
                raise AssertionError(f"expected ValueError for HTTP {status_code}")
            except ValueError as exc:
                assert needle in str(exc).lower(), str(exc)
                assert str(status_code) in str(exc)
