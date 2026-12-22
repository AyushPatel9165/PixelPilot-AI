"""Figma connection schemas (Screen 5 — connection & verification)."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class FigmaConnectionRead(BaseModel):
    """Status of the server-side Figma token (never exposes the token)."""

    model_config = ConfigDict(extra="forbid")

    configured: bool
    handle: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)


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
    manifest_version: int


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
