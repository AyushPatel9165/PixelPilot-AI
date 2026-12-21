"""Figma connection schemas (Screen 5 — connection & verification)."""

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
