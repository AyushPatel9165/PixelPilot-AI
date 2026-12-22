"""Validation & QA endpoints: submit a run, read latest or by id."""

from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ProjectNotFoundError, QANotFoundError
from app.db.database import get_db
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.common import ErrorResponse
from app.schemas.qa import QARunRead

router = APIRouter()

ERROR_RESPONSES = {
    404: {
        "model": ErrorResponse,
        "description": "Project or QA run not found",
    },
    409: {
        "model": ErrorResponse,
        "description": (
            "No completed code-generation run exists, or a QA run is already "
            "in progress"
        ),
    },
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


def get_qa_runner(request: Request):
    runner = getattr(request.app.state, "qa_runner", None)
    if runner is None:  # pragma: no cover - lifespan always installs it
        raise RuntimeError("QA runner is not initialized")
    return runner


@router.post(
    "/{project_id}/qa",
    response_model=QARunRead,
    status_code=status.HTTP_202_ACCEPTED,
    responses=ERROR_RESPONSES,
    summary="Run validation & QA on the generated application",
    description=(
        "Queues a background QA execution against the latest completed "
        "code-generation run: structural, configuration, token, route, secret, "
        "dependency, type-check and build checks, with a bounded auto-fix "
        "cycle. Browser checks are skipped with an explicit reason when no "
        "approved browser dependency is available."
    ),
)
def submit_qa(
    project_id: UUID,
    http_response: Response,
    session: Session = Depends(get_db),
    runner=Depends(get_qa_runner),
) -> QARunRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    run = runner.submit(project_id)
    http_response.status_code = status.HTTP_202_ACCEPTED
    return run


@router.get(
    "/{project_id}/qa",
    response_model=QARunRead | None,
    responses=ERROR_RESPONSES,
    summary="Get the latest QA run (null when none exists yet)",
)
def get_latest_qa(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> QARunRead | None:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    run = session.execute(
        select(QARun)
        .where(QARun.project_id == project_id)
        .order_by(QARun.created_at.desc(), QARun.id.desc())
        .limit(1)
    ).scalar_one_or_none()
    if run is None:
        return None
    return run


@router.get(
    "/{project_id}/qa/{run_id}",
    response_model=QARunRead,
    responses=ERROR_RESPONSES,
    summary="Get a QA run",
)
def get_qa(
    project_id: UUID,
    run_id: UUID,
    session: Session = Depends(get_db),
) -> QARunRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    run = session.execute(
        select(QARun).where(
            QARun.project_id == project_id,
            QARun.id == run_id,
        )
    ).scalar_one_or_none()
    if run is None:
        raise QANotFoundError(project_id, str(run_id))
    return run
