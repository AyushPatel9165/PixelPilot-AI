"""Figma connection schemas (Screen 5 — connection & verification)."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class FigmaConnectionRead(BaseModel):
    """Status of the server-side Figma token (never exposes the token)."""

    model_config = ConfigDict(extra="forbid")

    configured: bool
    handle: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    status: Literal["not_configured", "connected", "invalid_token", "unreachable"] = (
        "not_configured"
    )
    message: str | None = Field(default=None, max_length=500)


class FigmaVerifyRead(BaseModel):
    """Live metadata returned after a successful file verification."""

    model_config = ConfigDict(extra="forbid")

    file_key: str = Field(min_length=1, max_length=255)
    file_name: str | None = Field(default=None, max_length=500)
    version: str | None = Field(default=None, max_length=255)
    last_modified: str | None = Field(default=None, max_length=255)
    thumbnail_url: str | None = Field(default=None, max_length=2048)
    role: str | None = Field(default=None, max_length=64)


class FigmaPayloadRead(BaseModel):
    """Design payload consumed by the bundled Figma plugin."""

    model_config = ConfigDict(extra="forbid")

    schema_: str = Field(alias="schema", min_length=1, max_length=64)
    generated_at: str = Field(min_length=1, max_length=64)
    project: dict = Field(default_factory=dict)
    tokens: dict = Field(default_factory=dict)
    buttons: list[str] = Field(default_factory=list)
    frames: list[dict] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    manifest_version: int
    layout: dict | None = None


class FigmaBridgeFeedRead(BaseModel):
    """Auto-render feed for the Figma plugin bridge.

    Stateless: the plugin sends the last key it rendered (`since`) and
    the feed replies with the newest manifest-backed payload.
    """

    model_config = ConfigDict(extra="forbid")

    has_update: bool
    key: str | None = Field(default=None, max_length=128)
    project_id: UUID | None = None
    project_name: str | None = Field(default=None, max_length=255)
    validation: str | None = Field(
        default=None,
        max_length=16,
        description=(
            "Delivery validation checklist status for the newest project: "
            "'passed' or 'failed'. The feed never serves a payload until "
            "this is 'passed' — Figma only receives validated output."
        ),
    )
    payload: FigmaPayloadRead | None = None


class FigmaCreatedFrame(BaseModel):
    """Actual frame created inside Figma Desktop by the local plugin."""

    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=255)
    width: int = Field(gt=0, le=10000)
    height: int | None = Field(default=None, ge=0, le=50000)
    node_id: str | None = Field(default=None, max_length=128)
    sections_created: int = Field(default=0, ge=0)
    auto_layout_applied: bool = False


class FigmaGenerationReportCreate(BaseModel):
    """Actual generation outcome reported back by the Figma Desktop plugin."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["completed", "partial", "failed"]
    manifest_version: int | None = Field(default=None, ge=1)
    file_name: str | None = Field(default=None, max_length=500)
    page_name: str | None = Field(default=None, max_length=255)
    page_id: str | None = Field(default=None, max_length=128)
    frames_created: list[FigmaCreatedFrame] = Field(default_factory=list, max_length=50)
    sections_created: int = Field(default=0, ge=0)
    components_created: int = Field(default=0, ge=0)
    instances_created: int = Field(default=0, ge=0)
    nodes_created: int = Field(default=0, ge=0)
    auto_layout_status: Literal["applied", "partial", "unavailable", "not_verified"] = (
        "not_verified"
    )
    duration_ms: int = Field(default=0, ge=0)
    failed_operations: list[str] = Field(default_factory=list, max_length=50)
    skipped_operations: list[str] = Field(default_factory=list, max_length=50)
    warnings: list[str] = Field(default_factory=list, max_length=50)
    error_message: str | None = Field(default=None, max_length=1000)


class FigmaGenerationReportRead(FigmaGenerationReportCreate):
    project_id: UUID
    recorded_at: str
    source: Literal["figma_desktop_plugin"] = "figma_desktop_plugin"
