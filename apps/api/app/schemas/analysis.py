from datetime import datetime
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from typing_extensions import TypeAliasType

from app.services.fixture_registry import FixtureNotFoundError, get_fixture_definition

AnalysisMode = Literal["fixture", "restricted_live"]
AnalysisStatus = Literal[
    "queued",
    "running",
    "cancelling",
    "retrying",
    "completed",
    "failed",
    "cancelled",
]
ObservationProvenance = Literal["observed", "inferred", "unavailable"]

T = TypeVar("T")


class StrictSchema(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class ObservedObservation(StrictSchema, Generic[T]):
    provenance: Literal["observed"]
    value: T
    method: str = Field(min_length=1)

    @field_validator("method")
    @classmethod
    def require_nonblank_method(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Observation method must not be blank.")
        return cleaned


class InferredObservation(StrictSchema, Generic[T]):
    provenance: Literal["inferred"]
    value: T
    method: str = Field(min_length=1)
    confidence: float = Field(ge=0, le=1)

    @field_validator("method")
    @classmethod
    def require_nonblank_method(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Observation method must not be blank.")
        return cleaned


class UnavailableObservation(StrictSchema):
    provenance: Literal["unavailable"]
    value: None
    reason: str = Field(min_length=1)

    @field_validator("reason")
    @classmethod
    def require_nonblank_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Unavailable observation reason must not be blank.")
        return cleaned


Observation = TypeAliasType(
    "Observation",
    Annotated[
        ObservedObservation[T] | InferredObservation[T] | UnavailableObservation,
        Field(discriminator="provenance"),
    ],
    type_params=(T,),
)


class FixtureAnalysisRequest(StrictSchema):
    mode: Literal["fixture"]
    fixture_id: str = Field(min_length=1)

    @field_validator("fixture_id", mode="before")
    @classmethod
    def clean_fixture_id(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @field_validator("fixture_id")
    @classmethod
    def require_registered_fixture(cls, value: str) -> str:
        try:
            get_fixture_definition(value)
        except FixtureNotFoundError as exc:
            raise ValueError(str(exc)) from exc
        return value


class RestrictedLiveAnalysisRequest(StrictSchema):
    mode: Literal["restricted_live"]
    fixture_id: None


AnalysisCreateRequest = Annotated[
    FixtureAnalysisRequest | RestrictedLiveAnalysisRequest,
    Field(discriminator="mode"),
]


class SourceObservations(StrictSchema):
    requested_url: Observation[str]
    final_url: Observation[str]
    status_code: Observation[int]
    inspected_at: Observation[str]


class MetadataTag(StrictSchema):
    name: Observation[str]
    content: Observation[str]


class PageMetadata(StrictSchema):
    title: Observation[str]
    description: Observation[str]
    language: Observation[str]
    canonical_url: Observation[str]
    tags: Observation[list[MetadataTag]]


class NavigationItem(StrictSchema):
    label: Observation[str]
    href: Observation[str]
    role: Observation[str]


class ContentSection(StrictSchema):
    heading: Observation[str]
    heading_level: Observation[int]
    text: Observation[str]


class Typography(StrictSchema):
    font_families: Observation[list[str]]
    font_sizes_px: Observation[list[float]]
    font_weights: Observation[list[int]]
    line_heights_px: Observation[list[float]]


class ColorSample(StrictSchema):
    value: Observation[str]
    css_property: Observation[str]
    usage_count: Observation[int]


class Dimensions(StrictSchema):
    width_px: int = Field(ge=0)
    height_px: int = Field(ge=0)


class LayoutObservation(StrictSchema):
    viewport: Observation[Dimensions]
    document_size: Observation[Dimensions]
    horizontal_overflow: Observation[bool]
    spacing_px: Observation[list[float]]


class AssetObservation(StrictSchema):
    src: Observation[str]
    alt: Observation[str]
    rendered_width_px: Observation[float]
    rendered_height_px: Observation[float]


class FormFieldObservation(StrictSchema):
    type: Observation[str]
    name: Observation[str]
    label: Observation[str]
    required: Observation[bool]


class FormObservation(StrictSchema):
    method: Observation[str]
    action: Observation[str]
    fields: Observation[list[FormFieldObservation]]


class ButtonObservation(StrictSchema):
    label: Observation[str]
    type: Observation[str]
    disabled: Observation[bool]
    visible: Observation[bool]


class ControlsObservation(StrictSchema):
    forms: Observation[list[FormObservation]]
    buttons: Observation[list[ButtonObservation]]


class ResponsiveObservation(StrictSchema):
    viewport: Observation[Dimensions]
    navigation_visible: Observation[bool]
    horizontal_overflow: Observation[bool]
    visible_heading_count: Observation[int]


class AnalysisWarning(StrictSchema):
    code: str = Field(min_length=1)
    message: str = Field(min_length=1)
    provenance: Literal["observed", "inferred"]


class Truncation(StrictSchema):
    truncated: bool
    limits_hit: list[str]
    counts: dict[str, int]

    @field_validator("counts")
    @classmethod
    def require_nonnegative_counts(cls, value: dict[str, int]) -> dict[str, int]:
        if any(count < 0 for count in value.values()):
            raise ValueError("Truncation counts must not be negative.")
        return value


class AnalysisResult(StrictSchema):
    schema_version: Literal[1]
    mode: AnalysisMode
    source: SourceObservations
    metadata: PageMetadata
    navigation: Observation[list[NavigationItem]]
    sections: Observation[list[ContentSection]]
    typography: Observation[Typography]
    colors: Observation[list[ColorSample]]
    layout: Observation[list[LayoutObservation]]
    assets: Observation[list[AssetObservation]]
    controls: ControlsObservation
    responsive: Observation[list[ResponsiveObservation]]
    warnings: list[AnalysisWarning]
    truncation: Truncation


class AnalysisResponse(StrictSchema):
    id: UUID
    project_id: UUID
    mode: AnalysisMode
    fixture_id: str | None
    status: AnalysisStatus
    progress: int = Field(ge=0, le=100)
    stage: str | None
    attempt_number: int = Field(ge=1)
    retry_of_id: UUID | None
    result: AnalysisResult | None
    error_code: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime
    started_at: datetime | None
    finished_at: datetime | None

    @model_validator(mode="after")
    def validate_mode_and_fixture(self) -> "AnalysisResponse":
        if self.mode == "fixture":
            if self.fixture_id is None:
                raise ValueError("Fixture analyses require a fixture ID.")
            try:
                get_fixture_definition(self.fixture_id)
            except FixtureNotFoundError as exc:
                raise ValueError(str(exc)) from exc
        elif self.fixture_id is not None:
            raise ValueError("Restricted-live analyses must not have a fixture ID.")

        if self.result is not None and self.result.mode != self.mode:
            raise ValueError("Analysis result mode must match the analysis mode.")
        return self