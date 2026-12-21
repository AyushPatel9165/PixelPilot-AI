from datetime import UTC, datetime
from uuid import uuid4

import pytest
from pydantic import TypeAdapter, ValidationError

from app.schemas.analysis import (
    AnalysisCreateRequest,
    AnalysisResult,
    AnalysisResponse,
    FixtureAnalysisRequest,
    Observation,
    RestrictedLiveAnalysisRequest,
)


def test_fixture_analysis_request_accepts_registered_fixture() -> None:
    request = TypeAdapter(AnalysisCreateRequest).validate_python(
        {"mode": "fixture", "fixture_id": "landing-v1"}
    )

    assert isinstance(request, FixtureAnalysisRequest)
    assert request.fixture_id == "landing-v1"


@pytest.mark.parametrize(
    "payload",
    [
        {"mode": "fixture"},
        {"mode": "fixture", "fixture_id": ""},
        {"mode": "fixture", "fixture_id": "   "},
        {"mode": "fixture", "fixture_id": "unknown"},
        {
            "mode": "fixture",
            "fixture_id": "landing-v1",
            "website_url": "https://example.test",
        },
        {
            "mode": "fixture",
            "fixture_id": "landing-v1",
            "project_id": str(uuid4()),
        },
    ],
)
def test_invalid_fixture_request_is_rejected(payload: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        TypeAdapter(AnalysisCreateRequest).validate_python(payload)


def test_unsupported_mode_is_rejected() -> None:
    with pytest.raises(ValidationError):
        TypeAdapter(AnalysisCreateRequest).validate_python(
            {"mode": "live", "fixture_id": None}
        )


def test_restricted_live_contract_requires_null_fixture_id() -> None:
    request = TypeAdapter(AnalysisCreateRequest).validate_python(
        {"mode": "restricted_live", "fixture_id": None}
    )

    assert isinstance(request, RestrictedLiveAnalysisRequest)

    with pytest.raises(ValidationError):
        TypeAdapter(AnalysisCreateRequest).validate_python(
            {"mode": "restricted_live", "fixture_id": "landing-v1"}
        )


@pytest.mark.parametrize(
    "observation",
    [
        {"provenance": "observed", "value": "Title", "method": "DOM", "confidence": 0.8},
        {"provenance": "inferred", "value": "Title", "method": "heuristic"},
        {
            "provenance": "inferred",
            "value": "Title",
            "method": "heuristic",
            "confidence": 1.1,
        },
        {"provenance": "unavailable", "value": None},
        {"provenance": "unavailable", "value": "Title", "reason": "Not present"},
        {"provenance": "unavailable", "value": None, "reason": "   "},
        {"provenance": "unknown", "value": "Title"},
    ],
)
def test_invalid_observation_provenance_combinations_are_rejected(
    observation: dict[str, object],
) -> None:
    with pytest.raises(ValidationError):
        TypeAdapter(Observation[str]).validate_python(observation)


def test_valid_observation_variants_are_accepted() -> None:
    adapter = TypeAdapter(Observation[str])

    observed = adapter.validate_python(
        {"provenance": "observed", "value": "Title", "method": "DOM"}
    )
    inferred = adapter.validate_python(
        {
            "provenance": "inferred",
            "value": "Title",
            "method": "heuristic",
            "confidence": 0.75,
        }
    )
    unavailable = adapter.validate_python(
        {"provenance": "unavailable", "value": None, "reason": "Not available"}
    )

    assert observed.provenance == "observed"
    assert inferred.provenance == "inferred"
    assert unavailable.provenance == "unavailable"


def test_observation_rejects_string_for_numeric_value() -> None:
    with pytest.raises(ValidationError):
        TypeAdapter(Observation[int]).validate_python(
            {"provenance": "observed", "value": "200", "method": "DOM"}
        )


def test_analysis_response_enforces_mode_and_fixture_id_consistency() -> None:
    common = {
        "id": uuid4(),
        "project_id": uuid4(),
        "status": "queued",
        "progress": 0,
        "stage": "queued",
        "attempt_number": 1,
        "retry_of_id": None,
        "result": None,
        "error_code": None,
        "error_message": None,
        "created_at": datetime.now(UTC),
        "updated_at": datetime.now(UTC),
        "started_at": None,
        "finished_at": None,
    }

    fixture_response = AnalysisResponse(
        **common,
        mode="fixture",
        fixture_id="landing-v1",
    )
    assert fixture_response.fixture_id == "landing-v1"

    with pytest.raises(ValidationError):
        AnalysisResponse(**common, mode="fixture", fixture_id=None)

    with pytest.raises(ValidationError):
        AnalysisResponse(**common, mode="restricted_live", fixture_id="landing-v1")


def test_analysis_json_schemas_are_emittable() -> None:
    TypeAdapter(AnalysisCreateRequest).json_schema()
    AnalysisResult.model_json_schema()
    AnalysisResponse.model_json_schema()
