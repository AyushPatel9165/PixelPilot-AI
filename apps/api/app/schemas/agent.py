"""Schemas for the one-input website → Figma + code agent."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AgentRunRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    reference: str = Field(
        min_length=1,
        max_length=500,
        description="Website URL (https://…) or bare name (e.g. stripe).",
    )

    @field_validator("reference")
    @classmethod
    def strip_reference(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("reference must not be blank")
        return cleaned


class AgentRunRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    project_id: UUID
    name: str
    website_url: str
    mode: str = "restricted_live"
    pipeline_run_id: UUID
    source_type: str | None = None
    canonical_url: str | None = None
    source_identity: str | None = None
    source_note: str | None = None
