"""Schema for the design + delivery validation checklist."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ValidationCheck(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    label: str
    status: str  # "passed" | "warning" | "failed"
    detail: str


class ValidationSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    passed: int
    warning: int
    failed: int
    total: int


class DesignValidationRead(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_: str = Field(alias="schema", default="pixelpilot.design-validation/1")
    project_id: UUID
    project_name: str
    generated_at: str
    status: str  # "passed" | "failed"
    summary: ValidationSummary
    checks: list[ValidationCheck]
