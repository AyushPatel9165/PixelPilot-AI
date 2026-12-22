"""Dashboard statistics — aggregated workflow metrics (Screen 1)."""

from pydantic import BaseModel, ConfigDict, Field


class DailyBucket(BaseModel):
    """One calendar day of activity (UTC)."""

    model_config = ConfigDict(extra="forbid")

    date: str = Field(min_length=10, max_length=10, description="YYYY-MM-DD")
    count: int = Field(ge=0)


class RecentEvent(BaseModel):
    """A single aggregated workflow event for the dashboard feed."""

    model_config = ConfigDict(extra="forbid")

    project_id: str
    project_name: str
    stage: str = Field(min_length=1, max_length=32)
    status: str = Field(min_length=1, max_length=32)
    message: str = Field(min_length=1, max_length=300)
    at: str = Field(min_length=1, max_length=40)


class DashboardStatsRead(BaseModel):
    """Counts derived from the real persisted workflow records."""

    model_config = ConfigDict(extra="forbid")

    projects_total: int = Field(ge=0)
    projects_created_last7_days: int = Field(ge=0)
    analyses_completed: int = Field(ge=0)
    analyses_active: int = Field(ge=0)
    manifests_total: int = Field(ge=0)
    generation_runs_completed: int = Field(ge=0)
    files_generated: int = Field(ge=0)
    qa_runs_completed: int = Field(ge=0)
    qa_checks_passed: int = Field(ge=0)
    qa_checks_failed: int = Field(ge=0)
    qa_pass_rate: float = Field(ge=0, le=100)
    projects_created_daily: list[DailyBucket] = Field(default_factory=list)
    generations_completed_daily: list[DailyBucket] = Field(default_factory=list)
    recent_events: list[RecentEvent] = Field(default_factory=list)
