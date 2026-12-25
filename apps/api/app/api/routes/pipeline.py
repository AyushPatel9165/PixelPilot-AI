"""One-click pipeline endpoints: run analysis → design → code → QA."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.exceptions import (
    ProjectNotFoundError,
)
from app.db.database import get_db
from app.models.project import Project
from app.schemas.common import ErrorResponse
from app.schemas.pipeline import PipelineRunRead, PipelineStartRequest
from app.services.fixture_registry import (
    FixtureNotFoundError,
    get_fixture_definition,
)
from app.services.pipeline_runner import get_latest_run, get_run

router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project or pipeline run not found"},
    409: {
        "model": ErrorResponse,
        "description": "A pipeline is already running, or prerequisites are missing",
    },
    422: {"model": ErrorResponse, "description": "Invalid pipeline request"},
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


def _pipeline_runner(request: Request):
    runner = getattr(request.app.state, "pipeline_runner", None)
    if runner is None:  # pragma: no cover - lifespan always installs it
        raise RuntimeError("Pipeline runner is not initialized")
    return runner


@router.post(
    "/{project_id}/pipeline",
    response_model=PipelineRunRead,
    status_code=status.HTTP_202_ACCEPTED,
    responses=ERROR_RESPONSES,
    summary="Run the full pipeline (analysis → design → code → QA)",
    description=(
        "Queues a background run that chains every stage using the same "
        "services as the individual screens. One pipeline per project at "
        "a time; per-stage progress is persisted on the run record."
    ),
)
def start_pipeline(
    project_id: UUID,
    payload: PipelineStartRequest,
    http_response: Response,
    request: Request,
    session: Session = Depends(get_db),
) -> PipelineRunRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    if payload.mode == "fixture":
        fixture_id = payload.fixture_id or "landing-v1"
        try:
            get_fixture_definition(fixture_id)
        except FixtureNotFoundError as exc:
            raise HTTPException(
                status_code=422,
                detail=f"Unknown fixture_id {fixture_id!r}.",
            ) from exc
    else:
        if not project.source_url:
            detail = (
                "Live-URL mode needs a project website URL — set it "
                "first, or run in fixture mode."
            )
            if project.screenshot_metadata:
                detail += (
                    " Screenshot-reference analysis is not supported yet "
                    "(no vision model is configured)."
                )
            raise HTTPException(status_code=409, detail=detail)
        fixture_id = None

    run = _pipeline_runner(request).submit(
        project_id, mode=payload.mode, fixture_id=fixture_id
    )
    http_response.status_code = status.HTTP_202_ACCEPTED
    return run


@router.get(
    "/{project_id}/pipeline",
    response_model=PipelineRunRead | None,
    responses=ERROR_RESPONSES,
    summary="Get the latest pipeline run (null when none exists yet)",
)
def get_latest_pipeline(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> PipelineRunRead | None:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    run = get_latest_run(session, project_id)
    if run is None:
        return None
    return run


@router.get(
    "/{project_id}/pipeline/{run_id}",
    response_model=PipelineRunRead,
    responses=ERROR_RESPONSES,
    summary="Get a pipeline run",
)
def get_pipeline(
    project_id: UUID,
    run_id: UUID,
    session: Session = Depends(get_db),
) -> PipelineRunRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    return get_run(session, project_id, run_id)
