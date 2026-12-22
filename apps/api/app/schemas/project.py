from datetime import datetime
from typing import Literal
from urllib.parse import urlsplit
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TargetDevice = Literal["desktop", "tablet", "mobile"]
ProjectThemePreference = Literal["light", "dark", "both"]
DesignFidelity = Literal["close-reference", "inspired-reference"]
SourceType = Literal["website_url", "screenshot", "figma"]
ProjectStatus = Literal["draft"]
ScreenshotType = Literal["image/png", "image/jpeg", "image/webp", "image/svg+xml"]
FigmaConnectionStatus = Literal[
    "not_requested",
    "pending",
    "connected",
    "inaccessible",
    "invalid",
]

MAX_PROJECT_NAME_LENGTH = 80
MAX_DESCRIPTION_LENGTH = 500
MAX_SCREENSHOT_COUNT = 5
MAX_SCREENSHOT_SIZE_BYTES = 20 * 1024 * 1024  # B2/R13:20 MB per file
MAX_FIGMA_URL_LENGTH = 2048
MAX_FIGMA_NODE_ID_LENGTH = 128


def _clean_optional_text(value: object) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip()
    return cleaned or None


def _normalize_figma_node_id(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if ":" not in cleaned:
        cleaned = cleaned.replace("-", ":", 1)
    if len(cleaned) > MAX_FIGMA_NODE_ID_LENGTH:
        raise ValueError("Figma node ID is too long.")
    if not all(part.isdigit() for part in cleaned.split(":")):
        raise ValueError("Figma node ID must use a numeric node format such as 0:1.")
    return cleaned


def _parse_figma_url(value: str | None) -> tuple[str | None, str | None]:
    if value is None:
        return None, None
    cleaned = value.strip()
    if not cleaned:
        return None, None
    try:
        parsed = urlsplit(cleaned)
        parsed.port
    except ValueError as exc:
        raise ValueError("Figma URL must be a valid HTTP or HTTPS URL.") from exc
    if (
        parsed.scheme.lower() not in {"http", "https"}
        or parsed.hostname not in {"figma.com", "www.figma.com"}
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise ValueError("Figma URL must be a figma.com design URL.")

    parts = parsed.path.strip("/").split("/")
    if len(parts) < 2 or parts[0] not in {"design", "file"}:
        raise ValueError("Figma URL must contain /design/<file-key> or /file/<file-key>.")
    file_key = parts[1]
    if not (22 <= len(file_key) <= 128) or not file_key.replace("_", "").replace("-", "").isalnum():
        raise ValueError("Figma URL contains an invalid file key.")

    query = parsed.query
    node_id = None
    for item in query.split("&"):
        if item.startswith("node-id="):
            node_id = item.split("=", 1)[1]
            break
    return file_key, _normalize_figma_node_id(node_id)


def _clean_required_text(value: object, field_name: str) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} must not be blank.")
    return cleaned


def _validate_website_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    try:
        parsed = urlsplit(cleaned)
        hostname = parsed.hostname
        parsed.port
    except ValueError as exc:
        raise ValueError("Website URL must be a valid HTTP or HTTPS URL.") from exc
    if (
        parsed.scheme.lower() not in {"http", "https"}
        or not parsed.netloc
        or not hostname
        or parsed.username is not None
        or parsed.password is not None
    ):
        raise ValueError("Website URL must be a valid HTTP or HTTPS URL without credentials.")
    return cleaned


class ScreenshotMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    type: ScreenshotType
    size: int = Field(gt=0, le=MAX_SCREENSHOT_SIZE_BYTES)
    # Server-assigned for uploaded image bytes; null for metadata-only entries.
    id: str | None = Field(default=None, max_length=64)
    file_url: str | None = Field(default=None, max_length=512)

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: object) -> object:
        return _clean_required_text(value, "Screenshot name")


class ProjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=MAX_PROJECT_NAME_LENGTH)
    description: str = Field(default="", max_length=MAX_DESCRIPTION_LENGTH)
    website_url: str | None = Field(default=None, max_length=2048)
    figma_file_url: str | None = Field(default=None, max_length=MAX_FIGMA_URL_LENGTH)
    figma_file_key: str | None = Field(default=None, max_length=128)
    figma_node_id: str | None = Field(default=None, max_length=MAX_FIGMA_NODE_ID_LENGTH)
    figma_page_name: str | None = Field(default=None, max_length=255)
    figma_version: str | None = Field(default=None, max_length=128)
    figma_connection_status: FigmaConnectionStatus = "not_requested"
    screenshots: list[ScreenshotMetadata] = Field(
        default_factory=list,
        max_length=MAX_SCREENSHOT_COUNT,
    )
    target_devices: list[TargetDevice] = Field(min_length=1, max_length=3)
    theme_preference: ProjectThemePreference
    design_fidelity: DesignFidelity

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: object) -> object:
        return _clean_required_text(value, "Project name")

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("website_url", mode="before")
    @classmethod
    def clean_website_url(cls, value: object) -> object:
        if value is None:
            return None
        if not isinstance(value, str):
            return value
        return value.strip() or None

    @field_validator("website_url")
    @classmethod
    def validate_website_url(cls, value: str | None) -> str | None:
        return _validate_website_url(value)

    @field_validator(
        "figma_file_url",
        "figma_file_key",
        "figma_node_id",
        "figma_page_name",
        "figma_version",
        mode="before",
    )
    @classmethod
    def clean_optional_figma_text(cls, value: object) -> object:
        return _clean_optional_text(value)

    @field_validator("figma_node_id")
    @classmethod
    def validate_figma_node_id(cls, value: str | None) -> str | None:
        return _normalize_figma_node_id(value)

    @model_validator(mode="after")
    def validate_figma_source(self) -> "ProjectCreate":
        if self.figma_file_url is not None:
            parsed_key, url_node_id = _parse_figma_url(self.figma_file_url)
            if self.figma_file_key is not None and self.figma_file_key != parsed_key:
                raise ValueError("Figma file key does not match the Figma file URL.")
            self.figma_file_key = parsed_key
            if self.figma_node_id is None:
                self.figma_node_id = url_node_id
            if self.figma_connection_status == "not_requested":
                self.figma_connection_status = "pending"
        elif self.figma_file_key is not None:
            if not (22 <= len(self.figma_file_key) <= 128):
                raise ValueError("Figma file key must be between 22 and 128 characters.")
            if not self.figma_file_key.replace("_", "").replace("-", "").isalnum():
                raise ValueError("Figma file key contains invalid characters.")
        elif self.figma_node_id is not None or self.figma_page_name is not None:
            raise ValueError("Figma node or page details require a Figma file URL or file key.")
        return self

    @field_validator("target_devices")
    @classmethod
    def unique_target_devices(cls, value: list[TargetDevice]) -> list[TargetDevice]:
        if len(set(value)) != len(value):
            raise ValueError("Target devices must not contain duplicates.")
        return value

    @model_validator(mode="after")
    def require_project_source(self) -> "ProjectCreate":
        if (
            self.website_url is None
            and not self.screenshots
            and self.figma_file_url is None
            and self.figma_file_key is None
        ):
            raise ValueError("Provide a Figma URL, website URL, or at least one screenshot.")
        return self


class ProjectUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=MAX_PROJECT_NAME_LENGTH)
    description: str | None = Field(default=None, max_length=MAX_DESCRIPTION_LENGTH)
    website_url: str | None = Field(default=None, max_length=2048)
    figma_file_url: str | None = Field(default=None, max_length=MAX_FIGMA_URL_LENGTH)
    figma_file_key: str | None = Field(default=None, max_length=128)
    figma_node_id: str | None = Field(default=None, max_length=MAX_FIGMA_NODE_ID_LENGTH)
    figma_page_name: str | None = Field(default=None, max_length=255)
    figma_version: str | None = Field(default=None, max_length=128)
    figma_connection_status: FigmaConnectionStatus | None = None
    screenshots: list[ScreenshotMetadata] | None = Field(
        default=None,
        max_length=MAX_SCREENSHOT_COUNT,
    )
    target_devices: list[TargetDevice] | None = Field(
        default=None,
        min_length=1,
        max_length=3,
    )
    theme_preference: ProjectThemePreference | None = None
    design_fidelity: DesignFidelity | None = None

    @field_validator("name", mode="before")
    @classmethod
    def clean_name(cls, value: object) -> object:
        if value is None:
            return None
        return _clean_required_text(value, "Project name")

    @field_validator("description", mode="before")
    @classmethod
    def clean_description(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("website_url", mode="before")
    @classmethod
    def clean_website_url(cls, value: object) -> object:
        if value is None:
            return None
        if not isinstance(value, str):
            return value
        return value.strip() or None

    @field_validator("website_url")
    @classmethod
    def validate_website_url(cls, value: str | None) -> str | None:
        return _validate_website_url(value)

    @field_validator(
        "figma_file_url",
        "figma_file_key",
        "figma_node_id",
        "figma_page_name",
        "figma_version",
        mode="before",
    )
    @classmethod
    def clean_optional_figma_text(cls, value: object) -> object:
        return _clean_optional_text(value)

    @field_validator("figma_node_id")
    @classmethod
    def validate_figma_node_id(cls, value: str | None) -> str | None:
        return _normalize_figma_node_id(value)

    @field_validator("target_devices")
    @classmethod
    def unique_target_devices(
        cls,
        value: list[TargetDevice] | None,
    ) -> list[TargetDevice] | None:
        if value is not None and len(set(value)) != len(value):
            raise ValueError("Target devices must not contain duplicates.")
        return value

    @model_validator(mode="after")
    def reject_null_required_values(self) -> "ProjectUpdate":
        non_nullable = {
            "name",
            "target_devices",
            "theme_preference",
            "design_fidelity",
        }
        for field_name in non_nullable.intersection(self.model_fields_set):
            if getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null.")
        return self


class ProjectRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: UUID
    name: str
    description: str
    source_type: SourceType
    website_url: str | None
    figma_file_key: str | None
    figma_file_url: str | None
    figma_node_id: str | None
    figma_page_name: str | None
    figma_version: str | None
    figma_connection_status: FigmaConnectionStatus
    screenshots: list[ScreenshotMetadata]
    target_devices: list[TargetDevice]
    theme_preference: ProjectThemePreference
    design_fidelity: DesignFidelity
    status: ProjectStatus
    created_at: datetime
    updated_at: datetime
