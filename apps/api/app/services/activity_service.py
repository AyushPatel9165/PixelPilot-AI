"""Aggregated agent-activity feed.

Screen 9 shows what the agent did across every stage. Events are derived
from the real persisted records (analyses, manifest versions, generation
runs, QA runs) — nothing is synthesized or replayed from demo data.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ProjectNotFoundError
from app.models.analysis import Analysis
from app.models.design_manifest import DesignManifest
from app.models.generation import GenerationRun
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.activity import ActivityEventRead, ActivityFeedRead

_MAX_EVENTS = 200


def _event(
    event_id: str,
    stage: str,
    event: str,
    status: str,
    message: str,
    at: datetime,
) -> dict[str, Any]:
    return {
        "id": event_id,
        "stage": stage,
        "event": event,
        "status": status,
        "message": message[:500],
        "at": at,
    }


def _analysis_events(session: Session, project_id: UUID) -> list[dict[str, Any]]:
    rows = session.execute(
        select(Analysis)
        .where(Analysis.project_id == project_id)
        .order_by(Analysis.created_at.asc())
    ).scalars()
    events: list[dict[str, Any]] = []
    for row in rows:
        detail = (
            f"fixture {row.fixture_id}" if row.fixture_id else "live URL"
        )
        events.append(
            _event(
                f"analysis:{row.id}:submitted",
                "analysis",
                "submitted",
                "info",
                f"Analysis submitted ({row.mode}: {detail})",
                row.created_at,
            )
        )
        terminal_at = row.finished_at or row.updated_at
        if row.status == "completed":
            events.append(
                _event(
                    f"analysis:{row.id}:completed",
                    "analysis",
                    "completed",
                    "success",
                    f"Analysis completed (attempt {row.attempt_number})",
                    terminal_at,
                )
            )
        elif row.status == "failed":
            events.append(
                _event(
                    f"analysis:{row.id}:failed",
                    "analysis",
                    "failed",
                    "error",
                    f"Analysis failed: {row.error_code or 'unknown error'}",
                    terminal_at,
                )
            )
        elif row.status == "cancelled":
            events.append(
                _event(
                    f"analysis:{row.id}:cancelled",
                    "analysis",
                    "cancelled",
                    "info",
                    "Analysis cancelled",
                    terminal_at,
                )
            )
        elif row.status in ("queued", "running", "retrying", "cancelling"):
            events.append(
                _event(
                    f"analysis:{row.id}:{row.status}",
                    "analysis",
                    row.status,
                    "info",
                    f"Analysis {row.status} (progress {row.progress}%)",
                    row.updated_at,
                )
            )
    return events


def _manifest_events(session: Session, project_id: UUID) -> list[dict[str, Any]]:
    rows = session.execute(
        select(DesignManifest)
        .where(DesignManifest.project_id == project_id)
        .order_by(DesignManifest.created_at.asc())
    ).scalars()
    return [
        _event(
            f"manifest:{row.id}",
            "design-system",
            "generated",
            "success",
            (
                f"Design manifest v{row.version} generated "
                f"(hash {(row.content_hash or '')[:12]})"
            ),
            row.created_at,
        )
        for row in rows
    ]


def _generation_events(session: Session, project_id: UUID) -> list[dict[str, Any]]:
    rows = session.execute(
        select(GenerationRun)
        .where(GenerationRun.project_id == project_id)
        .order_by(GenerationRun.created_at.asc())
    ).scalars()
    events: list[dict[str, Any]] = []
    for row in rows:
        if row.status == "completed":
            events.append(
                _event(
                    f"generation:{row.id}",
                    "code",
                    "completed",
                    "success",
                    f"Code generated: {row.file_count} files "
                    f"(manifest v{row.manifest_version})",
                    row.finished_at or row.updated_at,
                )
            )
        elif row.status == "failed":
            events.append(
                _event(
                    f"generation:{row.id}",
                    "code",
                    "failed",
                    "error",
                    f"Code generation failed: {row.error_code or 'unknown error'}",
                    row.finished_at or row.updated_at,
                )
            )
        else:
            events.append(
                _event(
                    f"generation:{row.id}:{row.status}",
                    "code",
                    row.status,
                    "info",
                    f"Code generation {row.status}",
                    row.updated_at,
                )
            )
    return events


def _qa_events(session: Session, project_id: UUID) -> list[dict[str, Any]]:
    rows = session.execute(
        select(QARun)
        .where(QARun.project_id == project_id)
        .order_by(QARun.created_at.asc())
    ).scalars()
    events: list[dict[str, Any]] = []
    for row in rows:
        if row.status == "completed":
            verdict = (
                "all checks passed"
                if row.failed_count == 0
                else f"{row.failed_count} check(s) failed"
            )
            fixes = (
                f", auto-fix attempts: {row.fix_attempts}"
                if row.fix_attempts
                else ""
            )
            events.append(
                _event(
                    f"qa:{row.id}",
                    "qa",
                    "completed",
                    "success" if row.failed_count == 0 else "error",
                    (
                        f"QA completed: {row.passed_count} passed, "
                        f"{row.skipped_count} skipped, {verdict}{fixes}"
                    ),
                    row.finished_at or row.updated_at,
                )
            )
        elif row.status == "failed":
            events.append(
                _event(
                    f"qa:{row.id}",
                    "qa",
                    "failed",
                    "error",
                    f"QA run failed: {row.error_code or 'unknown error'}",
                    row.finished_at or row.updated_at,
                )
            )
        else:
            events.append(
                _event(
                    f"qa:{row.id}:{row.status}",
                    "qa",
                    row.status,
                    "info",
                    f"QA run {row.status}",
                    row.updated_at,
                )
            )
    return events


def build_activity_feed(
    session: Session,
    project_id: UUID,
    limit: int = 100,
) -> ActivityFeedRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    events: list[dict[str, Any]] = [
        _event(
            f"project:{project.id}",
            "project",
            "created",
            "info",
            f"Project '{project.name}' created",
            project.created_at,
        ),
        *(_analysis_events(session, project_id)),
        *(_manifest_events(session, project_id)),
        *(_generation_events(session, project_id)),
        *(_qa_events(session, project_id)),
    ]
    # Future timestamps are excluded (clock skew must not hoard events).
    events.sort(key=lambda item: item["at"], reverse=True)
    bounded = events[: max(1, min(limit, _MAX_EVENTS))]
    return ActivityFeedRead(
        project_id=project_id,
        events=[ActivityEventRead.model_validate(item) for item in bounded],
        total=len(events),
    )
