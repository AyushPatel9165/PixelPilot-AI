"""Dashboard statistics service — every number maps to persisted rows."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.analysis import Analysis
from app.models.design_manifest import DesignManifest
from app.models.generation import GenerationRun
from app.models.pipeline import PipelineRun
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.stats import DailyBucket, DashboardStatsRead, RecentEvent

_ACTIVE_ANALYSIS_STATUSES = ("queued", "running", "retrying", "cancelling")
_DASHBOARD_WINDOW_DAYS = 30
_RECENT_EVENT_LIMIT = 5


def _as_utc(value: datetime) -> datetime:
    """Normalize stored datetimes (aware or naive-UTC) to aware UTC."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _daily_buckets(rows: list[datetime]) -> list[DailyBucket]:
    """Bucket timestamps into the last 30 UTC calendar days (zero-filled)."""
    today = datetime.now(timezone.utc).date()
    counts: dict[str, int] = {}
    for value in rows:
        day = _as_utc(value).date()
        offset = (today - day).days
        if 0 <= offset < _DASHBOARD_WINDOW_DAYS:
            key = day.isoformat()
            counts[key] = counts.get(key, 0) + 1
    return [
        DailyBucket(date=(today - timedelta(days=offset)).isoformat(), count=0)
        if (today - timedelta(days=offset)).isoformat() not in counts
        else DailyBucket(
            date=(today - timedelta(days=offset)).isoformat(),
            count=counts[(today - timedelta(days=offset)).isoformat()],
        )
        for offset in range(_DASHBOARD_WINDOW_DAYS - 1, -1, -1)
    ]


def _recent_events(session: Session) -> list[RecentEvent]:
    """Latest workflow events across stages, newest first, with project names."""
    project_rows = session.execute(select(Project)).scalars()
    projects = {str(p.id): p.name for p in project_rows}

    candidates: list[tuple[datetime, str, str, str, str]] = []

    for analysis in session.execute(
        select(Analysis).order_by(Analysis.updated_at.desc()).limit(10)
    ).scalars():
        if analysis.status == "completed":
            message = "Website analysis completed"
        elif analysis.status in _ACTIVE_ANALYSIS_STATUSES:
            message = "Website analysis in progress"
        elif analysis.status == "failed":
            message = "Website analysis failed"
        else:
            continue
        candidates.append(
            (_as_utc(analysis.updated_at), str(analysis.project_id), "analysis",
             analysis.status, message)
        )

    for run in session.execute(
        select(GenerationRun).order_by(GenerationRun.updated_at.desc()).limit(10)
    ).scalars():
        if run.status == "completed":
            message = f"Code generated: {run.file_count} files"
        elif run.status in ("queued", "running"):
            message = "Code generation in progress"
        elif run.status == "failed":
            message = "Code generation failed"
        else:
            continue
        candidates.append(
            (_as_utc(run.updated_at), str(run.project_id), "code",
             run.status, message)
        )

    for run in session.execute(
        select(QARun).order_by(QARun.updated_at.desc()).limit(10)
    ).scalars():
        if run.status == "completed":
            message = (
                f"QA completed: {run.passed_count} passed"
                + (f", {run.failed_count} failed" if run.failed_count else "")
            )
        elif run.status in ("queued", "running"):
            message = "Validation & QA in progress"
        elif run.status == "failed":
            message = "Validation & QA failed"
        else:
            continue
        candidates.append(
            (_as_utc(run.updated_at), str(run.project_id), "qa",
             run.status, message)
        )

    for run in session.execute(
        select(PipelineRun).order_by(PipelineRun.updated_at.desc()).limit(10)
    ).scalars():
        if run.status == "completed":
            message = "Full pipeline completed"
        elif run.status in ("queued", "running"):
            message = f"Full pipeline running ({run.stage})"
        elif run.status == "failed":
            message = "Full pipeline failed"
        else:
            continue
        candidates.append(
            (_as_utc(run.updated_at), str(run.project_id), "pipeline",
             run.status, message)
        )

    candidates.sort(key=lambda item: item[0], reverse=True)
    events: list[RecentEvent] = []
    for at, project_id, stage, status, message in candidates[:_RECENT_EVENT_LIMIT]:
        events.append(
            RecentEvent(
                project_id=project_id,
                project_name=projects.get(project_id, "Project"),
                stage=stage,
                status=status,
                message=message,
                at=at.isoformat(),
            )
        )
    return events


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

    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    created_rows = session.execute(
        select(Project.created_at).order_by(Project.created_at.desc()).limit(500)
    ).all()
    created_dates = [row[0] for row in created_rows]
    projects_created_last7_days = sum(
        1 for value in created_dates if _as_utc(value) >= week_ago
    )

    generation_completed_dates = [
        row[0]
        for row in session.execute(
            select(GenerationRun.created_at)
            .where(GenerationRun.status == "completed")
            .order_by(GenerationRun.created_at.desc())
            .limit(500)
        ).all()
    ]

    return DashboardStatsRead(
        projects_total=projects_total,
        projects_created_last7_days=projects_created_last7_days,
        projects_created_daily=_daily_buckets(created_dates),
        generations_completed_daily=_daily_buckets(generation_completed_dates),
        recent_events=_recent_events(session),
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
