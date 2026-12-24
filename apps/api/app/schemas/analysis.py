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


NavigationCategory = Literal["primary", "footer", "cta", "content"]
ContentScope = Literal["website_owned", "platform_chrome"]
ColorRole = Literal[
    "background",
    "text",
    "primary",
    "secondary",
    "border",
    "accent",
    "cta",
    "decorative",
    "transparent",
    "gradient",
]
AssetSourceType = Literal["img", "srcset", "picture", "css_background", "other"]
AssetVerificationStatus = Literal[
    "verified", "broken", "blocked", "unverified", "skipped"
]
BrowserVerificationStatus = Literal["verified", "skipped", "failed"]


class NavigationItem(StrictSchema):
    label: Observation[str]
    href: Observation[str]
    role: Observation[str]
    normalized_url: str | None = None
    category: NavigationCategory = "content"
    occurrences: int = Field(default=1, ge=1)
    is_external: bool = False
    accessible_name: str | None = None
    content_scope: ContentScope = "website_owned"
    classification: str | None = None
    source_provenance: str | None = None


class ContentSection(StrictSchema):
    heading: Observation[str]
    heading_level: Observation[int]
    text: Observation[str]
    content_scope: ContentScope = "website_owned"
    classification: str | None = None
    source_provenance: str | None = None


class LoadedFontFace(StrictSchema):
    family: str
    status: str = "loaded"
    weight: str | None = None
    style: str | None = None


class TypographyStyleEntry(StrictSchema):
    category: Literal["heading", "body", "label", "button", "other"]
    selector: str
    font_family: str | None = None
    font_size_px: float | None = None
    font_weight: int | None = None
    line_height: str | None = None
    letter_spacing: str | None = None
    provenance: ObservationProvenance = "observed"
    source: str | None = None


class Typography(StrictSchema):
    font_families: Observation[list[str]]
    font_sizes_px: Observation[list[float]]
    font_weights: Observation[list[int]]
    line_heights_px: Observation[list[float]]
    raw_font_declarations: list[str] = Field(default_factory=list)
    resolved_font_families: list[str] = Field(default_factory=list)
    fallback_fonts: list[str] = Field(default_factory=list)
    unresolved_variables: list[str] = Field(default_factory=list)
    letter_spacings: list[str] = Field(default_factory=list)
    line_heights_raw: list[str] = Field(default_factory=list)
    hierarchy: list[TypographyStyleEntry] = Field(default_factory=list)
    loaded_font_faces: list[LoadedFontFace] = Field(default_factory=list)
    source_summary: str | None = None
    unavailable_fields: list[str] = Field(default_factory=list)


class ColorSample(StrictSchema):
    value: Observation[str]
    css_property: Observation[str]
    usage_count: Observation[int]
    normalized_value: str | None = None
    format: str | None = None
    role: ColorRole | None = None
    is_transparent: bool = False
    is_gradient_stop: bool = False
    is_shadow: bool = False
    is_overlay: bool = False
    is_syntax_color: bool = False
    computed_validated: bool = False
    source_variable: str | None = None
    provenance: ObservationProvenance | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)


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
    normalized_url: str | None = None
    final_url: str | None = None
    source_type: AssetSourceType = "img"
    loading: str | None = None
    declared_width: int | None = None
    declared_height: int | None = None
    occurrences: int = Field(default=1, ge=1)
    content_scope: ContentScope = "website_owned"
    priority_rank: int | None = None
    verification_status: AssetVerificationStatus = "unverified"
    http_status: int | None = None
    content_type: str | None = None
    verification_error: str | None = None


class FormFieldObservation(StrictSchema):
    type: Observation[str]
    name: Observation[str]
    label: Observation[str]
    required: Observation[bool]
    accessible_name: str | None = None
    selector: str | None = None


class FormObservation(StrictSchema):
    method: Observation[str]
    action: Observation[str]
    fields: Observation[list[FormFieldObservation]]
    selector: str | None = None


class ButtonObservation(StrictSchema):
    label: Observation[str]
    type: Observation[str]
    disabled: Observation[bool]
    visible: Observation[bool]
    element_tag: str = "button"
    role: str = "button"
    accessible_name: str | None = None
    selector: str | None = None
    href: str | None = None
    occurrences: int = Field(default=1, ge=1)
    content_scope: ContentScope = "website_owned"
    classification: str | None = None
    attributes: dict[str, str] = Field(default_factory=dict)


class InteractiveComponentObservation(StrictSchema):
    component_type: str
    element_tag: str
    role: str
    accessible_name: str | None = None
    selector: str | None = None
    occurrences: int = Field(default=1, ge=1)
    content_scope: ContentScope = "website_owned"
    classification: str | None = None
    sample_names: list[str] = Field(default_factory=list)
    sample_selectors: list[str] = Field(default_factory=list)
    attributes: dict[str, str] = Field(default_factory=dict)


class ControlsObservation(StrictSchema):
    forms: Observation[list[FormObservation]]
    buttons: Observation[list[ButtonObservation]]
    components: list[InteractiveComponentObservation] = Field(default_factory=list)
    raw_element_count: int = Field(default=0, ge=0)
    unique_pattern_count: int = Field(default=0, ge=0)


class ViewportTypographySummary(StrictSchema):
    heading_font_size_px: float | None = None
    heading_line_height_px: float | None = None
    body_font_size_px: float | None = None
    body_line_height_px: float | None = None


class ResponsiveObservation(StrictSchema):
    viewport: Observation[Dimensions]
    navigation_visible: Observation[bool]
    horizontal_overflow: Observation[bool]
    visible_heading_count: Observation[int]
    viewport_label: str | None = None
    screenshot_url: str | None = None
    document_width_px: int | None = None
    document_height_px: int | None = None
    content_width_px: int | None = None
    section_spacings_px: list[float] = Field(default_factory=list)
    grid_columns: list[int] = Field(default_factory=list)
    typography_summary: ViewportTypographySummary | None = None
    console_error_count: int | None = None
    failed_request_count: int | None = None
    status: BrowserVerificationStatus = "skipped"
    skip_reason: str | None = None


class AnalysisMetrics(StrictSchema):
    total_links: int = Field(default=0, ge=0)
    unique_links: int = Field(default=0, ge=0)
    duplicate_links_removed: int = Field(default=0, ge=0)
    website_owned_links: int = Field(default=0, ge=0)
    platform_chrome_links: int = Field(default=0, ge=0)
    website_owned_sections: int = Field(default=0, ge=0)
    platform_chrome_sections: int = Field(default=0, ge=0)
    raw_colors: int = Field(default=0, ge=0)
    semantic_color_tokens: int = Field(default=0, ge=0)
    transparent_colors: int = Field(default=0, ge=0)
    gradient_colors: int = Field(default=0, ge=0)
    raw_font_declarations: int = Field(default=0, ge=0)
    resolved_font_families: int = Field(default=0, ge=0)
    fallback_fonts_filtered: int = Field(default=0, ge=0)
    raw_interactive_elements: int = Field(default=0, ge=0)
    unique_component_patterns: int = Field(default=0, ge=0)
    extracted_assets: int = Field(default=0, ge=0)
    verified_assets: int = Field(default=0, ge=0)
    broken_assets: int = Field(default=0, ge=0)
    blocked_assets: int = Field(default=0, ge=0)
    unverified_assets: int = Field(default=0, ge=0)
    asset_verification_cap: int = Field(default=20, ge=1)
    asset_verification_cap_reached: bool = False
    analysis_mode: Literal["static", "browser_verified"] = "static"
    browser_status: BrowserVerificationStatus = "skipped"
    browser_skip_reason: str | None = None
    console_errors: list[str] = Field(default_factory=list)
    failed_requests: list[str] = Field(default_factory=list)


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
    metrics: AnalysisMetrics | None = None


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