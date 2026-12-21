import uuid
from datetime import UTC, datetime

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.database import utc_now
from app.models.analysis import Analysis
from app.models.project import Project
from app.schemas.analysis import AnalysisResult
from app.services.analysis_service import AnalysisService, MAX_ATTEMPTS

INSPECTED_AT = "2026-12-21T00:00:00Z"


def _observed_str(value: str) -> dict[str, str]:
    return {"provenance": "observed", "value": value, "method": "html.parser"}


def _observed_int(value: int) -> dict[str, object]:
    return {"provenance": "observed", "value": value, "method": "httpx"}


def _observed_list(value: list) -> dict[str, object]:
    return {"provenance": "observed", "value": value, "method": "html.parser"}


def minimal_result(mode: str) -> dict[str, object]:
    return {
        "schema_version": 1,
        "mode": mode,
        "source": {
            "requested_url": _observed_str("https://example.test"),
            "final_url": _observed_str("https://example.test"),
            "status_code": _observed_int(200),
            "inspected_at": _observed_str(INSPECTED_AT),
        },
        "metadata": {
            "title": _observed_str("Example"),
            "description": _observed_str("Example page."),
            "language": _observed_str("en"),
            "canonical_url": _observed_str("https://example.test"),
            "tags": _observed_list([]),
        },
        "navigation": {
            "provenance": "observed",
            "value": [
                {
                    "label": _observed_str("Home"),
                    "href": _observed_str("/"),
                    "role": _observed_str("link"),
                }
            ],
            "method": "html.parser",
        },
        "sections": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
        "typography": {
            "provenance": "observed",
            "value": {
                "font_families": _observed_list([]),
                "font_sizes_px": _observed_list([]),
                "font_weights": _observed_list([]),
                "line_heights_px": _observed_list([]),
            },
            "method": "none",
        },
        "colors": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
        "layout": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
        "assets": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
        "controls": {
            "forms": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
            "buttons": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
        },
        "responsive": {"provenance": "unavailable", "value": None, "reason": "Parser not implemented"},
        "warnings": [],
        "truncation": {"truncated": False, "limits_hit": [], "counts": {}},
    }


@pytest.fixture
def project_id(database) -> uuid.UUID:
    database.create_schema()
    with database.session_factory() as session:
        project = Project(
            name="Northstar Finance",
            description="A prototype for a finance dashboard.",
            source_type="website_url",
            source_url="https://example.test",
            selected_devices=["desktop"],
            preferred_theme="light",
            fidelity_preference="inspired-reference",
        )
        session.add(project)
        session.commit()
        session.refresh(project)
        return project.id


def create_analysis(database, project_id: uuid.UUID, mode: str = "fixture", fixture_id: str | None = None) -> Analysis:
    with database.session_factory() as session:
        return AnalysisService.create_analysis(session, project_id, mode, fixture_id)


def test_create_analysis_starts_queued(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")

    assert analysis.status == "queued"
    assert analysis.progress == 0
    assert analysis.attempt_number == 1
    assert analysis.retry_of_id is None
    assert analysis.fixture_id == "landing-v1"
    assert analysis.result is None
    assert analysis.error_code is None and analysis.error_message is None
    assert analysis.started_at is None and analysis.finished_at is None


def test_update_to_running_sets_started_at_once(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")

    running = AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=10)
    first_started_at = running.started_at

    again = AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=20)

    assert again.started_at == first_started_at
    assert again.progress == 20


def test_completed_persists_validated_result_and_finishes(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")
    result = minimal_result("fixture")
    AnalysisResult.model_validate(result)

    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=50)
    completed = AnalysisService.update_analysis_status(
        database.session_factory(),
        analysis.id,
        "completed",
        progress=100,
        result=result,
    )

    assert completed.status == "completed"
    assert completed.progress == 100
    assert completed.result == result
    assert completed.finished_at is not None
    assert completed.finished_at.tzinfo is not None
    assert AnalysisService.get_analysis(database.session_factory(), analysis.id).result == result


def test_completed_without_result_keeps_previous_result(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")
    result = minimal_result("fixture")
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=5, result=result)

    # Complete without passing new result should preserve previous result
    completed = AnalysisService.update_analysis_status(
        database.session_factory(), analysis.id, "completed", progress=100
    )
    assert completed.result == result


def test_unknown_status_values_are_rejected(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")

    with pytest.raises(ValueError, match="Invalid analysis status"):
        AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "bogus_status")


def test_invalid_status_transition_is_rejected(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")

    with pytest.raises(ValueError, match="Invalid status transition"):
        AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "completed")


def test_retry_lifecycle_and_max_attempts(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=50)
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "failed", progress=50, error_code="ERR", error_message="fail")

    # Failed -> retrying (attempt 1 -> 2)
    retrying1 = AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "retrying", progress=0)
    assert retrying1.status == "retrying"
    assert retrying1.attempt_number == 2

    # Retrying -> running -> failed -> retrying (attempt 2 -> 3)
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=10)
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "failed", progress=10)
    retrying2 = AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "retrying", progress=0)
    assert retrying2.attempt_number == 3

    # Attempt 3 -> running -> failed -> try retrying again should exceed MAX_ATTEMPTS (3)
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=10)
    AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "failed", progress=10)
    with pytest.raises(ValueError, match="maximum attempts"):
        AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "retrying", progress=0)


def test_update_missing_analysis_returns_none(database, project_id: uuid.UUID) -> None:
    assert AnalysisService.update_analysis_status(database.session_factory(), uuid.uuid4(), "running") is None


def test_list_project_analyses_orders_newest_first(database, project_id: uuid.UUID) -> None:
    first = create_analysis(database, project_id, fixture_id="landing-v1")
    second = create_analysis(database, project_id, fixture_id="landing-v1")

    listing = AnalysisService.list_project_analyses(database.session_factory(), project_id)

    assert [analysis.id for analysis in listing] == [second.id, first.id]


def test_analysis_list_excludes_other_projects(database, project_id: uuid.UUID) -> None:
    create_analysis(database, project_id, fixture_id="landing-v1")
    with database.session_factory() as session:
        other = Project(
            name="Other Project",
            description="A different project.",
            source_type="website_url",
            source_url="https://other.test",
            selected_devices=["mobile"],
            preferred_theme="dark",
            fidelity_preference="close-reference",
        )
        session.add(other)
        session.commit()
        other_id = other.id
    create_analysis(database, other_id, fixture_id="landing-v1")

    listing = AnalysisService.list_project_analyses(database.session_factory(), project_id)

    assert len(listing) == 1
    assert listing[0].project_id == project_id


def test_timestamps_are_utc_aware_and_ordered(database, project_id: uuid.UUID) -> None:
    analysis = create_analysis(database, project_id, fixture_id="landing-v1")
    running = AnalysisService.update_analysis_status(database.session_factory(), analysis.id, "running", progress=1)
    completed = AnalysisService.update_analysis_status(
        database.session_factory(), analysis.id, "completed", progress=100, result=minimal_result("fixture")
    )

    for field in ("created_at", "updated_at", "started_at", "finished_at"):
        value = getattr(completed, field)
        assert value is not None
        assert value.tzinfo is not None

    assert running.started_at is not None
    assert running.started_at.tzinfo is not None
    assert completed.created_at <= completed.updated_at <= datetime.now(UTC)
    assert completed.finished_at >= completed.started_at


def test_transaction_ownership_and_savepoint_isolation(database, project_id: uuid.UUID) -> None:
    # Test F8 transaction ownership / savepoint isolation
    with database.session_factory() as session:
        with session.begin():
            # Caller owns outer transaction
            analysis = AnalysisService.create_analysis(session, project_id, mode="fixture", fixture_id="landing-v1")
            assert analysis.id is not None

            # Update status inside caller's transaction using savepoint scope
            updated = AnalysisService.update_analysis_status(session, analysis.id, "running", progress=25)
            assert updated.status == "running"
            assert updated.progress == 25
