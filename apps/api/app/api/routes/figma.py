"""Figma connection endpoints: token status and file verification (Screen 5)."""

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import (
    DesignManifestNotFoundError,
    FigmaSourceNotLinkedError,
    FigmaTokenNotConfiguredError,
    ProjectNotFoundError,
)
from app.db.database import get_db
from app.models.design_manifest import DesignManifest
from app.models.project import Project
from app.schemas.common import ErrorResponse
from app.schemas.figma import (
    FigmaBridgeFeedRead,
    FigmaConnectionRead,
    FigmaGenerationReportCreate,
    FigmaGenerationReportRead,
    FigmaPayloadRead,
    FigmaVerifyRead,
)
from app.services import figma_service

logger = logging.getLogger(__name__)
router = APIRouter()

FIGMA_REPORT_DIR = Path(__file__).resolve().parents[3] / "data" / "figma_reports"

CONNECTION_RESPONSES = {
    502: {"model": ErrorResponse, "description": "Figma API unreachable or rejected the token"},
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}

VERIFY_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project not found"},
    409: {
        "model": ErrorResponse,
        "description": "Token not configured, or no Figma file linked",
    },
    **CONNECTION_RESPONSES,
}


def _token(settings: Settings) -> str:
    token = (settings.figma_api_token or "").strip()
    if not token:
        raise FigmaTokenNotConfiguredError()
    return token


def _report_path(project_id: UUID) -> Path:
    base = FIGMA_REPORT_DIR.resolve(strict=False)
    target = (base / f"{project_id}.json").resolve(strict=False)
    if not target.is_relative_to(base):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid project identifier.",
        )
    return target


@router.get(
    "/figma/connection",
    response_model=FigmaConnectionRead,
    responses=CONNECTION_RESPONSES,
    summary="Get the Figma API connection status",
    description=(
        "Reports whether FIGMA_API_TOKEN is configured and, when present, "
        "verifies it against the Figma API (returns the account handle). "
        "The token itself is never returned."
    ),
)
def get_figma_connection(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> FigmaConnectionRead:
    raw = (settings.figma_api_token or "").strip()
    if not raw:
        return FigmaConnectionRead(
            configured=False,
            handle=None,
            email=None,
            status="not_configured",
            message="FIGMA_API_TOKEN is not set in apps/api/.env. Local plugin import still works without it.",
        )
    identity = figma_service.get_connection(raw)
    return FigmaConnectionRead(
        configured=True,
        handle=identity.get("handle"),
        email=identity.get("email"),
        status="connected",
        message="Connected to Figma REST API.",
    )


@router.post(
    "/projects/{project_id}/figma/verify",
    response_model=FigmaVerifyRead,
    responses=VERIFY_RESPONSES,
    summary="Verify the linked Figma file against the Figma API",
    description=(
        "Fetches live metadata (name, version, last modified) for the "
        "project's linked Figma file, updates the stored version and marks "
        "the connection status as connected. Requires FIGMA_API_TOKEN and a "
        "saved Figma file URL."
    ),
)
def verify_figma_file(
    project_id: UUID,
    session: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> FigmaVerifyRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    token = _token(settings)

    file_key = project.figma_file_key
    if not file_key and project.figma_file_url:
        file_key = figma_service.extract_file_key(project.figma_file_url)
    if not file_key:
        raise FigmaSourceNotLinkedError(project_id)

    metadata = figma_service.get_file_metadata(token, file_key)

    project.figma_file_key = file_key
    project.figma_version = str(metadata.get("version") or "") or None
    project.figma_connection_status = "connected"
    session.commit()

    return FigmaVerifyRead(
        file_key=file_key,
        file_name=metadata.get("name"),
        version=metadata.get("version"),
        last_modified=metadata.get("last_modified"),
        thumbnail_url=metadata.get("thumbnail_url"),
        role=metadata.get("role"),
    )


@router.get(
    "/projects/{project_id}/figma/payload",
    response_model=FigmaPayloadRead | None,
    responses=VERIFY_RESPONSES,
    summary="Get the Figma plugin import payload (null before the first manifest)",
    description=(
        "Structured design data (tokens, frames, sections, buttons) built "
        "from the latest design manifest and analysis. The bundled Figma "
        "plugin fetches this URL and renders it as editable frames — the "
        "write path into Figma, since the REST API is read-only."
    ),
)
def get_figma_payload(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> FigmaPayloadRead | None:
    from app.services.figma_payload_service import build_figma_payload

    try:
        return build_figma_payload(session, project_id)
    except DesignManifestNotFoundError:
        # Payload needs a manifest; expected before analysis/generation.
        return None


@router.get(
    "/figma/bridge/feed",
    response_model=FigmaBridgeFeedRead,
    responses=VERIFY_RESPONSES,
    summary="Figma plugin auto-render feed (bridge)",
    description=(
        "Stateless feed for the plugin's Auto mode: returns the newest "
        "manifest-backed payload with a `key` (project:version). The "
        "plugin compares `key` with the last one it rendered (stored in "
        "plugin data) and builds frames only when it changes — zero "
        "clicks per project once Auto is on. The payload is withheld "
        "until the project's delivery validation checklist passes "
        "(analysis → manifest → tokens → payload → frames → code → QA), "
        "so Figma only ever receives validated, well-formed output; "
        "`validation` reports the current checklist status."
    ),
)
def get_figma_bridge_feed(
    since: str | None = Query(default=None, max_length=128),
    session: Session = Depends(get_db),
) -> FigmaBridgeFeedRead:
    from app.services.design_validation import build_design_validation
    from app.services.figma_payload_service import build_figma_payload

    latest = session.execute(
        select(DesignManifest)
        .order_by(DesignManifest.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()
    if latest is None:
        return FigmaBridgeFeedRead(has_update=False)

    payload = build_figma_payload(session, latest.project_id)
    project = session.get(Project, latest.project_id)
    key = f"{latest.project_id}:{latest.version}"

    # Delivery gate: serve only when the full validation checklist is
    # green — incomplete projects (missing analysis, QA not finished,
    # failed checks) never reach the Figma canvas.
    report = build_design_validation(session, latest.project_id)
    validation = str(report.get("status") or "failed")
    if validation != "passed":
        return FigmaBridgeFeedRead(
            has_update=False,
            key=key,
            project_id=latest.project_id,
            project_name=project.name if project else None,
            validation=validation,
            payload=None,
        )

    return FigmaBridgeFeedRead(
        has_update=since != key,
        key=key,
        project_id=latest.project_id,
        project_name=project.name if project else None,
        validation=validation,
        payload=payload,
    )


@router.post(
    "/projects/{project_id}/figma/report",
    response_model=FigmaGenerationReportRead,
    status_code=status.HTTP_201_CREATED,
    responses={404: {"model": ErrorResponse, "description": "Project not found"}},
    summary="Record an actual Figma Desktop plugin generation report",
    description=(
        "Stores the actual generation outcome reported by the local Figma Desktop "
        "plugin (created page, frames, component/node counts, Auto Layout status, "
        "errors, skipped items, measured duration). Never fabricates results."
    ),
)
def save_figma_report(
    project_id: UUID,
    report: FigmaGenerationReportCreate,
    session: Session = Depends(get_db),
) -> FigmaGenerationReportRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    record = FigmaGenerationReportRead(
        **report.model_dump(),
        project_id=project_id,
        recorded_at=datetime.now(timezone.utc).isoformat(),
    )
    target = _report_path(project_id)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(record.model_dump_json(indent=2), encoding="utf-8")
    logger.info(
        "Recorded Figma plugin report project=%s status=%s frames=%d components=%d duration_ms=%d",
        project_id,
        record.status,
        len(record.frames_created),
        record.components_created,
        record.duration_ms,
    )
    return record


@router.get(
    "/projects/{project_id}/figma/report",
    response_model=FigmaGenerationReportRead | None,
    responses={404: {"model": ErrorResponse, "description": "Project not found"}},
    summary="Get the latest actual Figma Desktop plugin generation report",
)
def get_figma_report(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> FigmaGenerationReportRead | None:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    target = _report_path(project_id)
    if not target.is_file():
        return None
    try:
        raw = json.loads(target.read_text(encoding="utf-8"))
        return FigmaGenerationReportRead.model_validate(raw)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed to read Figma report for %s: %s", project_id, exc)
        return None

