"""QA run schemas — a check report with controlled auto-fix metadata."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class QACheck(BaseModel):
    """One executed (or skipped) validation check."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=128)
    name: str = Field(min_length=1, max_length=256)
    status: Literal["passed", "failed", "skipped"]
    message: str = Field(min_length=1, max_length=2000)
    details: str | None = Field(default=None, max_length=4000)
    suggestion: str | None = Field(default=None, max_length=2000)
    duration_ms: int = Field(ge=0)


class QAFix(BaseModel):
    """A single auto-fix applied during the controlled re-test cycle."""

    model_config = ConfigDict(extra="forbid")

    check_id: str = Field(min_length=1, max_length=128)
    fix: str = Field(min_length=1, max_length=128)
    attempt: int = Field(ge=1)
    result: Literal["applied", "failed"]
    note: str | None = Field(default=None, max_length=2000)


class QARunRead(BaseModel):
    model_config = ConfigDict(extra="forbid", from_attributes=True)

    id: UUID
    project_id: UUID
    generation_run_id: UUID | None
    status: Literal["queued", "running", "completed", "failed"]
    checks: list[QACheck]
    passed_count: int = Field(ge=0)
    failed_count: int = Field(ge=0)
    skipped_count: int = Field(ge=0)
    fix_attempts: int = Field(ge=0)
    fixes_applied: list[QAFix]
    error_code: str | None = Field(default=None, max_length=128)
    error_message: str | None = Field(default=None, max_length=2000)
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


# Any-shaped check rows may arrive from older runs; validate loosely at the edge.
CheckRow = dict[str, Any]
