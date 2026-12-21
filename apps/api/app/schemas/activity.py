"""Activity feed schemas — aggregated agent-stage events (Screen 9)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

ActivityStage = Literal[
    "project",
    "analysis",
    "design-system",
    "code",
    "qa",
]
ActivityStatus = Literal["info", "success", "error"]


class ActivityEventRead(BaseModel):
    """One timestamped event from the project's agent workflow."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=200)
    stage: ActivityStage
    event: str = Field(min_length=1, max_length=64)
    status: ActivityStatus
    message: str = Field(min_length=1, max_length=500)
    at: datetime


class ActivityFeedRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    project_id: UUID
    events: list[ActivityEventRead]
    total: int = Field(ge=0)
