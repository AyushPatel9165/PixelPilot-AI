from datetime import datetime
import math
import re
from urllib.parse import unquote, urlsplit
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


SUPPORTED_SCHEMA_VERSION = "1.0"
MAX_PAGES = 500
MAX_NODES = 5000
MAX_COMPONENTS = 2000
MAX_ASSETS = 2000
MAX_CHILDREN_PER_NODE = 500
MAX_ASSET_REFS_PER_NODE = 500
MAX_INTERACTIONS_PER_NODE = 100
MAX_MOTION_PER_NODE = 100

SENSITIVE_KEY_PATTERN = re.compile(
    r"(?:^|[_-])(token|secret|password|passwd|api.?key|authorization|"
    r"credential|private.?key|access.?key|client.?secret|cookie|session|"
    r"signature)(?:$|[_-])",
    re.IGNORECASE,
)
SENSITIVE_QUERY_KEYS = {
    "token",
    "access_token",
    "auth",
    "authorization",
    "api_key",
    "apikey",
    "password",
    "secret",
    "signature",
    "x-amz-signature",
    "x-amz-credential",
}


def _require_finite(value: float | None) -> float | None:
    if value is not None and not math.isfinite(value):
        raise ValueError("Numeric manifest values must be finite.")
    return value


def _validate_safe_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlsplit(cleaned)
    if parsed.scheme.lower() not in {"http", "https"}:
        raise ValueError("Source URLs must use http or https.")
    if parsed.username or parsed.password:
        raise ValueError("Source URLs cannot contain embedded credentials.")
    for item in parsed.query.split("&"):
        key = item.split("=", 1)[0].lower()
        if key in SENSITIVE_QUERY_KEYS:
            raise ValueError("Source URLs cannot contain sensitive query parameters.")
    return cleaned


def _reject_sensitive_keys(
    value: object,
    path: str = "payload",
    depth: int = 0,
) -> None:
    if depth > 20:
        raise ValueError("Manifest nested objects cannot exceed 20 levels.")
    if isinstance(value, dict):
        if len(value) > 500:
            raise ValueError(f"{path} contains too many keys.")
        for key, nested in value.items():
            if not isinstance(key, str):
                raise ValueError(f"{path} contains a non-string key.")
            if SENSITIVE_KEY_PATTERN.search(key):
                raise ValueError(f"{path} contains sensitive metadata key '{key}'.")
            _reject_sensitive_keys(nested, f"{path}.{key}", depth + 1)
    elif isinstance(value, list):
        for index, nested in enumerate(value):
            _reject_sensitive_keys(nested, f"{path}[{index}]", depth + 1)

ProvenanceState = Literal[
    "observed",
    "inferred",
    "importer_provided",
    "unavailable",
]


class ProvenanceMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    state: ProvenanceState
    confidence: float | None = Field(default=None, ge=0, le=1)
    source_field: str | None = Field(default=None, max_length=255)
    reason: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_provenance(self) -> "ProvenanceMetadata":
        if self.state == "unavailable" and not self.reason:
            raise ValueError("Unavailable provenance requires a reason.")
        if self.state in {"observed", "importer_provided"} and self.confidence is None:
            self.confidence = 1.0
        return self


class SourceMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal["figma", "rest_api", "json_export", "other"]
    source_id: str = Field(min_length=1, max_length=255)
    name: str | None = Field(default=None, max_length=255)
    source_url: str | None = Field(default=None, max_length=2048)
    provider: str = Field(min_length=1, max_length=255)
    native_metadata: dict[str, object] = Field(default_factory=dict)
    provenance: ProvenanceMetadata

    @field_validator("source_url")
    @classmethod
    def validate_source_url(cls, value: str | None) -> str | None:
        return _validate_safe_url(value)

    @field_validator("native_metadata")
    @classmethod
    def validate_native_metadata(cls, value: dict[str, object]) -> dict[str, object]:
        _reject_sensitive_keys(value, "native_metadata")
        return value


class ExtractionMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["pending", "completed", "partial", "failed"]
    extracted_at: datetime | None = None
    tool: str | None = Field(default=None, max_length=255)
    partial: bool = False
    read_calls_used: int | None = Field(default=None, ge=0)
    missing_fields: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)

    @field_validator("missing_fields", "warnings")
    @classmethod
    def reject_blank_text(cls, value: list[str]) -> list[str]:
        if any(not item.strip() for item in value):
            raise ValueError("Manifest text lists cannot contain blank strings.")
        return value


class Bounds(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x: float
    y: float
    width: float = Field(ge=0)
    height: float = Field(ge=0)
    rotation: float | None = None
    opacity: float | None = Field(default=None, ge=0, le=1)
    provenance: ProvenanceMetadata


class Padding(BaseModel):
    model_config = ConfigDict(extra="forbid")

    top: float = Field(default=0, ge=0)
    right: float = Field(default=0, ge=0)
    bottom: float = Field(default=0, ge=0)
    left: float = Field(default=0, ge=0)


class LayoutProperties(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: Literal["NONE", "HORIZONTAL", "VERTICAL", "GRID"] | None = None
    wrap: bool | None = None
    gap: float | None = Field(default=None, ge=0)
    item_spacing: float | None = Field(default=None, ge=0)
    padding: Padding | None = None
    primary_alignment: str | None = Field(default=None, max_length=255)
    counter_alignment: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata


class Constraints(BaseModel):
    model_config = ConfigDict(extra="forbid")

    horizontal: str | None = Field(default=None, max_length=255)
    vertical: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata


class Fill(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str = Field(min_length=1, max_length=255)
    value: str | None = Field(default=None, max_length=255)
    opacity: float | None = Field(default=None, ge=0, le=1)
    visible: bool | None = None
    style_id: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata


class Stroke(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str = Field(min_length=1, max_length=255)
    value: str | None = Field(default=None, max_length=255)
    width: float | None = Field(default=None, ge=0)
    align: str | None = Field(default=None, max_length=255)
    style_id: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata


class Effect(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str = Field(min_length=1, max_length=255)
    visible: bool | None = None
    parameters: dict[str, object] = Field(default_factory=dict)
    provenance: ProvenanceMetadata


class Typography(BaseModel):
    model_config = ConfigDict(extra="forbid")

    font_family: str | None = Field(default=None, max_length=255)
    font_size: float | None = Field(default=None, gt=0)
    font_weight: int | float | None = None
    line_height: float | None = Field(default=None, gt=0)
    letter_spacing: float | None = None
    text_align: str | None = Field(default=None, max_length=255)
    style_id: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata


class ComponentReference(BaseModel):
    model_config = ConfigDict(extra="forbid")

    main_component_id: str | None = Field(default=None, max_length=255)
    instance_id: str | None = Field(default=None, max_length=255)
    variant_properties: dict[str, str] = Field(default_factory=dict)
    properties: dict[str, object] = Field(default_factory=dict)
    provenance: ProvenanceMetadata


class Interaction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trigger: str | None = Field(default=None, max_length=255)
    action: str = Field(min_length=1, max_length=255)
    target_node_id: str | None = Field(default=None, max_length=255)
    parameters: dict[str, object] = Field(default_factory=dict)
    provenance: ProvenanceMetadata


class Motion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str = Field(min_length=1, max_length=255)
    duration_ms: float | None = Field(default=None, ge=0)
    easing: str | None = Field(default=None, max_length=255)
    parameters: dict[str, object] = Field(default_factory=dict)
    provenance: ProvenanceMetadata


class ResponsiveInformation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    breakpoint_name: str | None = Field(default=None, max_length=255)
    min_width: float | None = Field(default=None, ge=0)
    max_width: float | None = Field(default=None, ge=0)
    layout_mode: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata

    @model_validator(mode="after")
    def validate_range(self) -> "ResponsiveInformation":
        if (
            self.min_width is not None
            and self.max_width is not None
            and self.min_width > self.max_width
        ):
            raise ValueError("Responsive min_width cannot exceed max_width.")
        return self


class ManifestNode(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=255)
    parent_id: str | None = Field(default=None, max_length=255)
    page_id: str | None = Field(default=None, max_length=255)
    name: str | None = Field(default=None, max_length=255)
    node_type: str = Field(min_length=1, max_length=255)
    visible: bool | None = None
    bounds: Bounds | None = None
    layout: LayoutProperties | None = None
    constraints: Constraints | None = None
    fills: list[Fill] = Field(default_factory=list)
    strokes: list[Stroke] = Field(default_factory=list)
    effects: list[Effect] = Field(default_factory=list)
    typography: Typography | None = None
    component: ComponentReference | None = None
    children: list[str] = Field(default_factory=list, max_length=MAX_CHILDREN_PER_NODE)
    asset_ids: list[str] = Field(default_factory=list, max_length=MAX_ASSET_REFS_PER_NODE)
    interactions: list[Interaction] = Field(
        default_factory=list,
        max_length=MAX_INTERACTIONS_PER_NODE,
    )
    motion: list[Motion] = Field(default_factory=list, max_length=MAX_MOTION_PER_NODE)
    responsive: ResponsiveInformation | None = None
    provenance: ProvenanceMetadata | None = None

    @field_validator("children", "asset_ids")
    @classmethod
    def reject_blank_references(cls, value: list[str]) -> list[str]:
        if any(not item.strip() for item in value):
            raise ValueError("Node references cannot contain blank IDs.")
        return value


class ManifestPage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=255)
    name: str = Field(min_length=1, max_length=255)
    node_type: Literal["PAGE"] = "PAGE"
    visible: bool | None = None
    frame_ids: list[str] = Field(default_factory=list)
    provenance: ProvenanceMetadata

    @field_validator("frame_ids")
    @classmethod
    def reject_blank_frames(cls, value: list[str]) -> list[str]:
        if any(not item.strip() for item in value):
            raise ValueError("Page frame IDs cannot contain blank values.")
        return value


class ComponentVariant(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=255)
    name: str | None = Field(default=None, max_length=255)
    properties: dict[str, str] = Field(default_factory=dict)
    provenance: ProvenanceMetadata


class ManifestComponent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=255)
    name: str = Field(min_length=1, max_length=255)
    component_set_id: str | None = Field(default=None, max_length=255)
    variants: list[ComponentVariant] = Field(default_factory=list)
    code_connect: dict[str, object] | None = None
    provenance: ProvenanceMetadata


class ColorStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    value: str
    color_space: str | None = Field(default=None, max_length=255)
    provenance: ProvenanceMetadata


class TypographyStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    typography: Typography


class EffectStyle(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    effect: Effect


class VariableValue(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    variable_type: str = Field(min_length=1, max_length=255)
    value: object | None = None
    modes: dict[str, object] = Field(default_factory=dict)
    provenance: ProvenanceMetadata


class StyleCollection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    colors: list[ColorStyle] = Field(default_factory=list)
    typography: list[TypographyStyle] = Field(default_factory=list)
    effects: list[EffectStyle] = Field(default_factory=list)
    grids: list[dict[str, object]] = Field(default_factory=list)
    variables: list[VariableValue] = Field(default_factory=list)


class AssetReference(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=255)
    node_id: str | None = Field(default=None, max_length=255)
    kind: Literal["image", "svg", "font", "video", "document", "other"]
    format: str | None = Field(default=None, max_length=255)
    source: Literal["export", "original", "generated", "external"]
    source_url: str | None = Field(default=None, max_length=2048)
    local_reference: str | None = Field(default=None, max_length=2048)
    width: float | None = Field(default=None, ge=0)
    height: float | None = Field(default=None, ge=0)
    sha256: str | None = Field(default=None, pattern=r"^[A-Fa-f0-9]{64}$")
    provenance: ProvenanceMetadata

    @field_validator("source_url")
    @classmethod
    def validate_asset_source_url(cls, value: str | None) -> str | None:
        return _validate_safe_url(value)

    @field_validator("local_reference")
    @classmethod
    def validate_safe_local_reference(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Asset local_reference cannot be blank.")
        decoded = unquote(cleaned)
        for _ in range(3):
            next_decoded = unquote(decoded)
            if next_decoded == decoded:
                break
            decoded = next_decoded
        cleaned = decoded.replace("\\", "/")
        if (
            cleaned.startswith("/")
            or cleaned.startswith("//")
            or re.match(r"^[A-Za-z]:/", cleaned)
            or ":" in cleaned
            or urlsplit(cleaned).scheme
        ):
            raise ValueError("Asset local_reference must be relative.")
        if ".." in cleaned.split("/"):
            raise ValueError("Asset local_reference cannot contain parent traversal.")
        if "\x00" in cleaned:
            raise ValueError("Asset local_reference cannot contain null bytes.")
        if any(part in {".", ""} for part in cleaned.split("/")):
            raise ValueError("Asset local_reference contains invalid path segments.")
        return cleaned


class DesignManifest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal["1.0"]
    source: SourceMetadata
    project_id: UUID | None = None
    extraction: ExtractionMetadata
    pages: list[ManifestPage] = Field(default_factory=list, max_length=MAX_PAGES)
    nodes: list[ManifestNode] = Field(default_factory=list, max_length=MAX_NODES)
    components: list[ManifestComponent] = Field(
        default_factory=list,
        max_length=MAX_COMPONENTS,
    )
    styles: StyleCollection = Field(default_factory=StyleCollection)
    assets: list[AssetReference] = Field(
        default_factory=list,
        max_length=MAX_ASSETS,
    )
    warnings: list[str] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)

    @field_validator("warnings", "missing_fields")
    @classmethod
    def reject_blank_manifest_text(cls, value: list[str]) -> list[str]:
        if any(not item.strip() for item in value):
            raise ValueError("Manifest text lists cannot contain blank strings.")
        return value

    @model_validator(mode="after")
    def validate_relationships(self) -> "DesignManifest":
        dumped_payload = self.model_dump(mode="python")
        _reject_sensitive_keys(dumped_payload, "manifest")

        def validate_finite_numbers(value: object) -> None:
            if isinstance(value, float):
                if not math.isfinite(value):
                    raise ValueError("Numeric manifest values must be finite.")
            elif isinstance(value, dict):
                for nested in value.values():
                    validate_finite_numbers(nested)
            elif isinstance(value, list):
                for nested in value:
                    validate_finite_numbers(nested)

        validate_finite_numbers(dumped_payload)

        page_ids = [page.id for page in self.pages]
        if len(page_ids) != len(set(page_ids)):
            raise ValueError("Duplicate page IDs are not allowed.")

        node_ids = [node.id for node in self.nodes]
        if len(node_ids) != len(set(node_ids)):
            raise ValueError("Duplicate node IDs are not allowed.")
        node_id_set = set(node_ids)

        page_id_set = set(page_ids)
        for page in self.pages:
            for frame_id in page.frame_ids:
                if frame_id not in node_id_set:
                    raise ValueError(
                        f"Page '{page.id}' references unknown frame '{frame_id}'."
                    )

        for node in self.nodes:
            if node.parent_id == node.id:
                raise ValueError(f"Node '{node.id}' cannot be its own parent.")
            if node.parent_id is not None and node.parent_id not in node_id_set:
                raise ValueError(
                    f"Node '{node.id}' references unknown parent '{node.parent_id}'."
                )
            if node.page_id is not None and node.page_id not in page_id_set:
                raise ValueError(
                    f"Node '{node.id}' references unknown page '{node.page_id}'."
                )

            for child_id in node.children:
                if child_id not in node_id_set:
                    raise ValueError(
                        f"Node '{node.id}' references unknown child '{child_id}'."
                    )
                child = next(item for item in self.nodes if item.id == child_id)
                if child.parent_id != node.id:
                    raise ValueError(
                        f"Child '{child_id}' has an inconsistent parent relationship."
                    )

        adjacency: dict[str, list[str]] = {node_id: [] for node_id in node_ids}
        for node in self.nodes:
            if node.parent_id is not None:
                adjacency[node.parent_id].append(node.id)
            for child_id in node.children:
                if child_id not in adjacency[node.id]:
                    adjacency[node.id].append(child_id)

        visiting: set[str] = set()
        visited: set[str] = set()

        def visit(node_id: str) -> None:
            if node_id in visiting:
                raise ValueError("Cycle detected in node parent-child relationships.")
            if node_id in visited:
                return
            visiting.add(node_id)
            for child_id in adjacency[node_id]:
                visit(child_id)
            visiting.remove(node_id)
            visited.add(node_id)

        for node_id in node_ids:
            visit(node_id)

        asset_ids = [asset.id for asset in self.assets]
        if len(asset_ids) != len(set(asset_ids)):
            raise ValueError("Duplicate asset IDs are not allowed.")
        for node in self.nodes:
            for asset_id in node.asset_ids:
                if asset_id not in set(asset_ids):
                    raise ValueError(
                        f"Node '{node.id}' references unknown asset '{asset_id}'."
                    )
        for asset in self.assets:
            if asset.node_id is not None and asset.node_id not in node_id_set:
                raise ValueError(
                    f"Asset '{asset.id}' references unknown node '{asset.node_id}'."
                )

        style_ids = {
            style.name
            for style in self.styles.colors
        } | {
            style.name
            for style in self.styles.typography
        } | {
            style.name
            for style in self.styles.effects
        }
        color_names = [style.name for style in self.styles.colors]
        typography_names = [style.name for style in self.styles.typography]
        effect_names = [style.name for style in self.styles.effects]
        variable_names = [variable.name for variable in self.styles.variables]
        if (
            len(color_names) != len(set(color_names))
            or len(typography_names) != len(set(typography_names))
            or len(effect_names) != len(set(effect_names))
            or len(variable_names) != len(set(variable_names))
        ):
            raise ValueError("Duplicate style or variable names are not allowed.")
        for node in self.nodes:
            for fill in node.fills:
                if fill.style_id is not None and fill.style_id not in style_ids:
                    raise ValueError(
                        f"Node '{node.id}' references unknown fill style "
                        f"'{fill.style_id}'."
                    )
            for stroke in node.strokes:
                if stroke.style_id is not None and stroke.style_id not in style_ids:
                    raise ValueError(
                        f"Node '{node.id}' references unknown stroke style "
                        f"'{stroke.style_id}'."
                    )
            if (
                node.typography is not None
                and node.typography.style_id is not None
                and node.typography.style_id not in style_ids
            ):
                raise ValueError(
                    f"Node '{node.id}' references unknown typography style "
                    f"'{node.typography.style_id}'."
                )

        component_ids = [component.id for component in self.components]
        if len(component_ids) != len(set(component_ids)):
            raise ValueError("Duplicate component IDs are not allowed.")
        component_id_set = set(component_ids)
        variant_ids: list[str] = []
        for component in self.components:
            for variant in component.variants:
                variant_ids.append(variant.id)
        if len(variant_ids) != len(set(variant_ids)):
            raise ValueError("Duplicate component variant IDs are not allowed.")
        valid_component_set_ids = component_id_set | set(variant_ids)
        for component in self.components:
            if (
                component.component_set_id is not None
                and component.component_set_id not in valid_component_set_ids
            ):
                raise ValueError(
                    f"Component '{component.id}' references unknown component set "
                    f"'{component.component_set_id}'."
                )

        for node in self.nodes:
            if (
                node.component is not None
                and node.component.main_component_id is not None
                and node.component.main_component_id not in component_id_set
            ):
                raise ValueError(
                    f"Node '{node.id}' references unknown component "
                    f"'{node.component.main_component_id}'."
                )
            if (
                node.component is not None
                and node.component.instance_id is not None
                and node.component.instance_id not in node_id_set
            ):
                raise ValueError(
                    f"Node '{node.id}' references unknown component instance "
                    f"'{node.component.instance_id}'."
                )
            for interaction in node.interactions:
                if (
                    interaction.target_node_id is not None
                    and interaction.target_node_id not in node_id_set
                ):
                    raise ValueError(
                        f"Node '{node.id}' has an interaction targeting unknown "
                        f"node '{interaction.target_node_id}'."
                    )
        return self


class ManifestImportResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    project_id: UUID
    version: int = Field(ge=1)
    duplicate: bool
    content_hash: str
    manifest: DesignManifest
    created_at: datetime


class ManifestVersionSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    project_id: UUID
    version: int = Field(ge=1)
    content_hash: str
    source_kind: str
    source_id: str
    status: str
    created_at: datetime


class ManifestVersionList(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[ManifestVersionSummary]
    total: int = Field(ge=0)
