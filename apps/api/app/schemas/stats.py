"""Dashboard statistics — aggregated workflow metrics (Screen 1)."""

from pydantic import BaseModel, ConfigDict, Field


class DashboardStatsRead(BaseModel):
    """Counts derived from the real persisted workflow records."""

    model_config = ConfigDict(extra="forbid")

    projects_total: int = Field(ge=0)
    analyses_completed: int = Field(ge=0)
    analyses_active: int = Field(ge=0)
    manifests_total: int = Field(ge=0)
    generation_runs_completed: int = Field(ge=0)
    files_generated: int = Field(ge=0)
    qa_runs_completed: int = Field(ge=0)
    qa_checks_passed: int = Field(ge=0)
    qa_checks_failed: int = Field(ge=0)
    qa_pass_rate: float = Field(ge=0, le=100)
