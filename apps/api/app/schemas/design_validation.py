"""Schema for the design + delivery validation checklist."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ValidationCheck(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    status: str  # "passed" | "warning" | "failed" | "skipped" | "unverified"
    detail: str
    required: bool = True


class ValidationSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    passed: int
    warning: int
    failed: int
    skipped: int = 0
    unverified: int = 0
    total: int


class DesignValidationRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_: str = Field(alias="schema", default="pixelpilot.design-validation/1")
    project_id: UUID
    project_name: str
    generated_at: str
    status: str  # "passed" | "completed_with_warnings" | "failed"
    scope: str = "delivery"
    source_classification: dict | None = None
    qa_summary: dict | None = None
    summary: ValidationSummary
    checks: list[ValidationCheck]
