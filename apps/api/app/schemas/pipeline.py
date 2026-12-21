"""Pipeline schemas — one-click staged execution (Screen 1 automation)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

PipelineStageName = Literal["analysis", "design-system", "code", "qa"]
PipelineStageStatus = Literal["pending", "running", "completed", "failed", "skipped"]


class PipelineStartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: Literal["fixture", "restricted_live"] = "fixture"
    fixture_id: str | None = Field(default=None, max_length=128)


class PipelineStageRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    stage: PipelineStageName
    status: PipelineStageStatus
    detail: str | None = Field(default=None, max_length=500)
    at: datetime


class PipelineRunRead(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: UUID
    project_id: UUID
    status: Literal["queued", "running", "completed", "failed"]
    stage: PipelineStageName
    stages: list[PipelineStageRead]
    mode: str
    fixture_id: str | None
    error_code: str | None = Field(default=None, max_length=128)
    error_message: str | None = Field(default=None, max_length=2000)
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None
