import threading
import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest

from app.db.database import Database, utc_now
from app.models.analysis import Analysis
from app.models.project import Project
from app.schemas.analysis import AnalysisResult
from app.services.analysis_runner import AnalysisRunner, DuplicateRunError
from app.services.analysis_service import AnalysisService
from app.services.fixture_registry import get_fixture_definition, list_fixture_ids


def _make_project(database: Database, **overrides) -> Project:
    database.create_schema()
    with database.session_factory() as session:
        project = Project(
            id=uuid.uuid4(),
            name="Test Project",
            description="A test project.",
            source_type="website_url",
            source_url="https://example.test",
            screenshot_metadata=[],
            selected_devices=["desktop", "mobile"],
            preferred_theme="both",
            fidelity_preference="inspired-reference",
            status="draft",
        )
        for key, value in overrides.items():
            setattr(project, key, value)
        session.add(project)
        session.commit()
        session.refresh(project)
        return project


def _fixture_result() -> dict:
    fixture_ids = list_fixture_ids()
    assert fixture_ids, "expected at least one registered fixture"
    definition = get_fixture_definition(fixture_ids[0])
    return {
        "schema_version": 1,
        "mode": "fixture",
        "source": {
            "requested_url": {
                "provenance": "observed",
                "value": f"fixture://{definition.fixture_id}",
                "method": "fixture.registry",
            },
            "final_url": {
                "provenance": "observed",
                "value": f"fixture://{definition.fixture_id}",
                "method": "fixture.registry",
            },
            "status_code": {"provenance": "observed", "value": 200, "method": "fixture.registry"},
            "inspected_at": {
                "provenance": "observed",
                "value": utc_now().isoformat(),
                "method": "fixture.registry",
            },
        },
        "metadata": {
            "title": {"provenance": "observed", "value": "", "method": "html.parser"},
            "description": {"provenance": "observed", "value": "", "method": "html.parser"},
            "language": {"provenance": "observed", "value": "en", "method": "html.parser"},
            "canonical_url": {
                "provenance": "observed",
                "value": f"fixture://{definition.fixture_id}",
                "method": "fixture.registry",
            },
            "tags": {"provenance": "observed", "value": [], "method": "html.parser"},
        },
        "navigation": {
            "provenance": "observed",
            "value": [],
            "method": "html.parser",
        },
        "sections": {
            "provenance": "unavailable",
            "value": None,
            "reason": "Parser not implemented",
        },
        "typography": {
            "provenance": "observed",
            "value": {
                "font_families": [],
                "font_sizes_px": [],
                "font_weights": [],
                "line_heights_px": [],
            },
            "method": "none",
        },
        "colors": {
            "provenance": "unavailable",
            "value": None,
            "reason": "Parser not implemented",
        },
        "layout": {
            "provenance": "unavailable",
            "value": None,
            "reason": "Parser not implemented",
        },
        "assets": {
            "provenance": "unavailable",
            "value": None,
            "reason": "Parser not implemented",
        },
        "controls": {
            "forms": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
            "buttons": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
        },
        "responsive": {
            "provenance": "unavailable",
            "value": None,
            "reason": "Parser not implemented",
        },
        "warnings": [],
        "truncation": {"truncated": False, "limits_hit": [], "counts": {}},
    }


def _wait_for_terminal(database: Database, analysis_id: uuid.UUID, timeout=5.0):
    import time

    deadline = utc_now().timestamp() + timeout
    while utc_now().timestamp() < deadline:
        time.sleep(0.05)
        with database.session_factory() as session:
            row = session.get(Analysis, analysis_id)
            session.expire(row)
            if row.status in ("completed", "failed", "cancelled"):
                return row
    with database.session_factory() as session:
        return session.get(Analysis, analysis_id)


def test_submit_runs_queued_to_completed(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])

    assert analysis.status == "queued"
    assert analysis.attempt_number == 1

    row = _wait_for_terminal(database, analysis.id)
    assert row.status == "completed"
    assert row.progress == 100
    assert row.finished_at is not None
    assert row.result is not None
    assert row.error_code is None
    assert row.error_message is None

    # Result validates against AnalysisResult schema.
    AnalysisResult.model_validate(row.result)


def test_submit_creates_queued_record(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])
    assert analysis.status == "queued"
    assert analysis.progress == 0

    with database.session_factory() as session:
        row = session.get(Analysis, analysis.id)
        assert row.status == "queued"


def test_duplicate_submission_prevented(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])

    # Submit the same analysis again while it runs → DuplicateRunError.
    with pytest.raises(DuplicateRunError):
        runner.submit(project.id, "fixture", list_fixture_ids()[0])


def test_get_status(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])
    status = runner.get_status(analysis.id)
    assert status is not None
    assert status["id"] == str(analysis.id)
    assert status["status"] == "queued"
    assert status["project_id"] == str(project.id)

    assert runner.get_status(uuid.uuid4()) is None


def test_list_active_prunes_finished(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])
    active = runner.list_active()
    assert any(item["id"] == str(analysis.id) for item in active)

    # Wait for it to finish so it gets pruned.
    _wait_for_terminal(database, analysis.id)
    active = runner.list_active()
    assert not any(item["id"] == str(analysis.id) for item in active)


def test_cancel_queued_analysis(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])
    assert runner.cancel(analysis.id) is True

    with database.session_factory() as session:
        row = session.get(Analysis, analysis.id)
        assert row.status == "cancelled"


def test_cancel_nonexistent_analysis(database: Database):
    runner = AnalysisRunner(database)
    assert runner.cancel(uuid.uuid4()) is False


def test_retry_failed_analysis(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])

    # Force the analysis into 'failed' status directly.
    with database.session_factory() as session:
        AnalysisService.update_analysis_status(
            session, analysis.id, "failed", progress=0,
            error_code="boom", error_message="boom",
        )

    assert runner.retry(analysis.id) is True

    row = _wait_for_terminal(database, analysis.id)
    assert row.status == "completed"
    assert row.attempt_number == 2


def test_retry_nonexistent_or_non_failed(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    # Non-existent.
    assert runner.retry(uuid.uuid4()) is False

    # Queued analysis cannot be retried.
    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])
    # Wait until running so it's definitely not 'failed'.
    _wait_for_terminal(database, analysis.id)
    assert runner.retry(analysis.id) is False


def test_rejects_unknown_mode(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "not_a_mode", None)

    row = _wait_for_terminal(database, analysis.id)
    assert row.status == "failed"
    assert row.error_code is not None


def test_recover_stalled_marks_running_failed(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)
    with database.session_factory() as session:
        analysis = Analysis(
            id=uuid.uuid4(),
            project_id=project.id,
            mode="fixture",
            fixture_id=list_fixture_ids()[0],
            status="running",
            progress=50,
            attempt_number=1,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        session.add(analysis)
        session.commit()
        stalled_id = analysis.id

    count = runner.recover_stalled()
    assert count == 1

    with database.session_factory() as session:
        row = session.get(Analysis, stalled_id)
        assert row.status == "failed"
        assert row.error_code == "runner_crash"


def test_recover_stalled_marks_cancelling_cancelled(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)
    with database.session_factory() as session:
        analysis = Analysis(
            id=uuid.uuid4(),
            project_id=project.id,
            mode="fixture",
            fixture_id=list_fixture_ids()[0],
            status="cancelling",
            progress=30,
            attempt_number=1,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
        session.add(analysis)
        session.commit()
        stalled_id = analysis.id

    count = runner.recover_stalled()
    assert count == 1

    with database.session_factory() as session:
        row = session.get(Analysis, stalled_id)
        assert row.status == "cancelled"


def test_concurrent_submit_same_analysis_no_duplicates(database: Database):
    runner = AnalysisRunner(database)
    project = _make_project(database)

    analysis = runner.submit(project.id, "fixture", list_fixture_ids()[0])

    results = []
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = [
            executor.submit(runner.submit, project.id, "fixture", list_fixture_ids()[0])
            for _ in range(5)
        ]
        for future in futures:
            try:
                results.append(future.result())
            except DuplicateRunError:
                results.append("duplicate")

    # Exactly one succeeded (the original), the rest were duplicates.
    assert results.count("duplicate") == 5
