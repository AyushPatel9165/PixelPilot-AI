"""Dashboard statistics service — every number maps to persisted rows."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.analysis import Analysis
from app.models.design_manifest import DesignManifest
from app.models.generation import GenerationRun
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.stats import DashboardStatsRead

_ACTIVE_ANALYSIS_STATUSES = ("queued", "running", "retrying", "cancelling")


def build_dashboard_stats(session: Session) -> DashboardStatsRead:
    projects_total = session.scalar(
        select(func.count()).select_from(Project)
    ) or 0

    analyses_completed = session.scalar(
        select(func.count())
        .select_from(Analysis)
        .where(Analysis.status == "completed")
    ) or 0
    analyses_active = session.scalar(
        select(func.count())
        .select_from(Analysis)
        .where(Analysis.status.in_(_ACTIVE_ANALYSIS_STATUSES))
    ) or 0

    manifests_total = session.scalar(
        select(func.count()).select_from(DesignManifest)
    ) or 0

    generation_runs_completed = session.scalar(
        select(func.count())
        .select_from(GenerationRun)
        .where(GenerationRun.status == "completed")
    ) or 0

    # Files currently generated: latest completed run per project (not the
    # sum of every historical regeneration).
    completed_runs = session.execute(
        select(GenerationRun)
        .where(GenerationRun.status == "completed")
        .order_by(GenerationRun.created_at.asc())
    ).scalars()
    latest_by_project: dict = {}
    for run in completed_runs:
        latest_by_project[run.project_id] = run
    files_generated = sum(run.file_count for run in latest_by_project.values())

    qa_completed = session.execute(
        select(QARun).where(QARun.status == "completed")
    ).scalars()
    qa_runs_completed = 0
    qa_checks_passed = 0
    qa_checks_failed = 0
    qa_runs_passed = 0
    for run in qa_completed:
        qa_runs_completed += 1
        qa_checks_passed += run.passed_count
        qa_checks_failed += run.failed_count
        if run.failed_count == 0:
            qa_runs_passed += 1
    qa_pass_rate = (
        round(100.0 * qa_runs_passed / qa_runs_completed, 1)
        if qa_runs_completed
        else 0.0
    )

    return DashboardStatsRead(
        projects_total=projects_total,
        analyses_completed=analyses_completed,
        analyses_active=analyses_active,
        manifests_total=manifests_total,
        generation_runs_completed=generation_runs_completed,
        files_generated=files_generated,
        qa_runs_completed=qa_runs_completed,
        qa_checks_passed=qa_checks_passed,
        qa_checks_failed=qa_checks_failed,
        qa_pass_rate=qa_pass_rate,
    )
