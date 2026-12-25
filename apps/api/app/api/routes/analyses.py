"""Analysis job endpoints: submit, poll, list, cancel and retry."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.exceptions import ProjectNotFoundError
from app.db.database import get_db
from app.services.website_analyzer import ANALYSIS_SCREENSHOT_DIR
from app.models.analysis import Analysis
from app.models.project import Project
from app.schemas.analysis import AnalysisCreateRequest, AnalysisResponse
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.services.analysis_runner import (
    AnalysisRunner,
    AnalysisRunnerError,
    DuplicateRunError,
)
from app.services.analysis_service import AnalysisService, MAX_ATTEMPTS

router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project or analysis not found"},
    409: {"model": ErrorResponse, "description": "Conflicting analysis state"},
    422: {"model": ErrorResponse, "description": "Request validation failed"},
    500: {"model": ErrorResponse, "description": "Internal server error"},
}


def get_analysis_runner(request: Request) -> AnalysisRunner:
    runner = getattr(request.app.state, "analysis_runner", None)
    if runner is None:  # pragma: no cover - lifespan always installs it
        raise RuntimeError("Analysis runner is not initialized.")
    return runner


def _load_project(session: Session, project_id: UUID) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    return project


def _load_scoped_analysis(
    session: Session, project_id: UUID, analysis_id: UUID
) -> Analysis:
    """Load an analysis only when it belongs to the given project."""
    analysis = session.get(Analysis, analysis_id)
    if analysis is None or analysis.project_id != project_id:
        raise ProjectNotFoundError(project_id)
    return analysis


def _to_response(analysis: Analysis) -> AnalysisResponse:
    return AnalysisResponse(
        id=analysis.id,
        project_id=analysis.project_id,
        mode=analysis.mode,
        fixture_id=analysis.fixture_id,
        status=analysis.status,
        progress=analysis.progress,
        stage=analysis.stage,
        attempt_number=analysis.attempt_number,
        retry_of_id=analysis.retry_of_id,
        result=analysis.result,
        error_code=analysis.error_code,
        error_message=analysis.error_message,
        created_at=analysis.created_at,
        updated_at=analysis.updated_at,
        started_at=analysis.started_at,
        finished_at=analysis.finished_at,
    )


@router.post(
    "/{project_id}/analyses",
    response_model=AnalysisResponse,
    status_code=status.HTTP_202_ACCEPTED,
    responses={**ERROR_RESPONSES, 202: {"description": "Analysis queued"}},
    summary="Submit an analysis",
    description=(
        "Queues a background analysis for the project. Fixture analyses run "
        "against a server-side fixture; restricted-live analyses fetch the "
        "project's website URL under SSRF protections."
    ),
)
def submit_analysis(
    project_id: UUID,
    payload: AnalysisCreateRequest,
    runner: AnalysisRunner = Depends(get_analysis_runner),
    session: Session = Depends(get_db),
) -> AnalysisResponse:
    project = _load_project(session, project_id)
    if payload.mode == "restricted_live" and not project.source_url:
        detail = "The project has no website URL to analyze."
        if project.screenshot_metadata:
            detail += (
                " Screenshot-reference analysis is not supported yet "
                "(no vision model is configured) — provide a website URL, "
                "or run a fixture-mode analysis."
            )
        raise HTTPException(status_code=422, detail=detail)
    try:
        analysis = runner.submit(
            project_id,
            payload.mode,
            payload.fixture_id if payload.mode == "fixture" else None,
        )
    except DuplicateRunError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except AnalysisRunnerError as exc:
        raise ProjectNotFoundError(project_id) from exc
    return _to_response(analysis)


@router.get(
    "/{project_id}/analyses",
    response_model=PaginatedResponse[AnalysisResponse],
    responses=ERROR_RESPONSES,
    summary="List project analyses",
)
def list_analyses(
    project_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    session: Session = Depends(get_db),
) -> PaginatedResponse[AnalysisResponse]:
    _load_project(session, project_id)
    analyses = AnalysisService.list_project_analyses(session, project_id)
    total = len(analyses)
    pages = max(1, (total + page_size - 1) // page_size)
    start = (page - 1) * page_size
    items = analyses[start : start + page_size]
    return PaginatedResponse(
        items=[_to_response(analysis) for analysis in items],
        page=page,
        page_size=page_size,
        total=total,
        pages=pages,
    )


@router.get(
    "/{project_id}/analyses/{analysis_id}",
    response_model=AnalysisResponse,
    responses=ERROR_RESPONSES,
    summary="Get an analysis",
)
def get_analysis(
    project_id: UUID,
    analysis_id: UUID,
    session: Session = Depends(get_db),
) -> AnalysisResponse:
    analysis = _load_scoped_analysis(session, project_id, analysis_id)
    return _to_response(analysis)


@router.post(
    "/{project_id}/analyses/{analysis_id}/cancel",
    response_model=AnalysisResponse,
    responses=ERROR_RESPONSES,
    summary="Cancel an analysis",
    description=(
        "Requests cancellation. Queued runs become cancelled immediately; "
        "running runs move through cancelling to cancelled."
    ),
)
def cancel_analysis(
    project_id: UUID,
    analysis_id: UUID,
    runner: AnalysisRunner = Depends(get_analysis_runner),
    session: Session = Depends(get_db),
) -> AnalysisResponse:
    analysis = _load_scoped_analysis(session, project_id, analysis_id)
    if analysis.status in ("completed", "failed", "cancelled"):
        raise HTTPException(
            status_code=409,
            detail=f"The analysis already finished with status {analysis.status!r}.",
        )
    captured_status = analysis.status
    captured_progress = analysis.progress

    # Release the read snapshot before any write: holding it across the
    # runner call can deadlock against the worker thread's commits (SQLite
    # read-then-write upgrade).
    session.rollback()

    requested = runner.cancel(analysis_id)
    if not requested:
        # No live thread owns this run (stale record after a restart).
        # Honour the cancellation directly for states that allow it.
        if captured_status in ("queued", "cancelling"):
            AnalysisService.update_analysis_status(
                session, analysis_id, "cancelled", progress=captured_progress
            )
            session.commit()
        else:
                raise HTTPException(
                status_code=409,
                detail="The analysis cannot be cancelled in its current state.",
            )

    session.expire_all()
    analysis = _load_scoped_analysis(session, project_id, analysis_id)
    return _to_response(analysis)


@router.post(
    "/{project_id}/analyses/{analysis_id}/retry",
    response_model=AnalysisResponse,
    status_code=status.HTTP_202_ACCEPTED,
    responses=ERROR_RESPONSES,
    summary="Retry a failed analysis",
)
def retry_analysis(
    project_id: UUID,
    analysis_id: UUID,
    runner: AnalysisRunner = Depends(get_analysis_runner),
    session: Session = Depends(get_db),
) -> AnalysisResponse:
    analysis = _load_scoped_analysis(session, project_id, analysis_id)
    if analysis.status != "failed":
        raise HTTPException(
            status_code=409,
            detail="Only failed analyses can be retried.",
        )
    if analysis.attempt_number >= MAX_ATTEMPTS:
        raise HTTPException(
            status_code=409,
            detail=f"The analysis already used all {MAX_ATTEMPTS} attempts.",
        )
    try:
        runner.retry(analysis_id)
    except DuplicateRunError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    session.expire_all()
    analysis = _load_scoped_analysis(session, project_id, analysis_id)
    return _to_response(analysis)


_ALLOWED_ANALYSIS_VIEWPORTS = frozenset({"desktop", "tablet", "mobile"})


@router.get(
    "/{project_id}/analyses/{analysis_id}/screenshots/{viewport}",
    responses={
        **ERROR_RESPONSES,
        404: {"model": ErrorResponse, "description": "Screenshot not found"},
    },
    summary="Serve a browser-captured analysis viewport screenshot",
)
def serve_analysis_screenshot(
    project_id: UUID,
    analysis_id: UUID,
    viewport: str,
    session: Session = Depends(get_db),
) -> FileResponse:
    if viewport not in _ALLOWED_ANALYSIS_VIEWPORTS:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Unknown viewport screenshot.",
        )
    _load_scoped_analysis(session, project_id, analysis_id)
    base = ANALYSIS_SCREENSHOT_DIR.resolve(strict=False)
    target = (base / str(project_id) / str(analysis_id) / f"{viewport}.png").resolve(
        strict=False
    )
    if not target.is_relative_to(base) or not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Viewport screenshot not found.",
        )
    return FileResponse(target, media_type="image/png", filename=f"{viewport}.png")

