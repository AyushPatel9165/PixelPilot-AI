"""Schemas for code-generation runs."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

GenerationStatus = Literal["queued", "running", "completed", "failed"]


class GenerationRunRead(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    id: UUID
    project_id: UUID
    status: GenerationStatus
    manifest_version: int | None = None
    files: list[str] = Field(default_factory=list)
    file_count: int = Field(ge=0)
    error_code: str | None = None
    error_message: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None
