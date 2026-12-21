"""Code-generation endpoints: run, list latest, fetch by id."""

from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.exceptions import GenerationRunNotFoundError
from app.db.database import get_db
from app.schemas.common import ErrorResponse
from app.schemas.generation import GenerationRunRead
from app.services import code_generator
from app.services.design_manifest_service import get_latest_manifest

router = APIRouter()

ERROR_RESPONSES = {
    404: {
        "model": ErrorResponse,
        "description": "Project, manifest or generation run not found",
    },
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


@router.post(
    "/{project_id}/generation",
    response_model=GenerationRunRead,
    status_code=status.HTTP_201_CREATED,
    responses=ERROR_RESPONSES,
    summary="Generate the application source code",
    description=(
        "Projects the latest design manifest into a runnable Vite + React "
        "+ TypeScript + Tailwind application under the local artifact root. "
        "Returns 404 when the project has no design manifest yet."
    ),
)
def generate_code(
    project_id: UUID,
    http_response: Response,
    session: Session = Depends(get_db),
) -> GenerationRunRead:
    # Raises DesignManifestNotFoundError (404) before any run is recorded
    # when no manifest exists for the project.
    get_latest_manifest(session, project_id)
    run = code_generator.generate_for_project(session, project_id)
    http_response.status_code = status.HTTP_201_CREATED
    return run


@router.get(
    "/{project_id}/generation",
    response_model=GenerationRunRead,
    responses={
        **ERROR_RESPONSES,
        404: {
            "model": ErrorResponse,
            "description": "Project or generation run not found",
        },
    },
    summary="Get the latest code-generation run",
)
def get_latest_generation(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> GenerationRunRead:
    run = code_generator.get_latest_run(session, project_id)
    if run is None:
        raise GenerationRunNotFoundError(project_id, "latest")
    return run


@router.get(
    "/{project_id}/generation/{run_id}",
    response_model=GenerationRunRead,
    responses=ERROR_RESPONSES,
    summary="Get a code-generation run",
)
def get_generation(
    project_id: UUID,
    run_id: UUID,
    session: Session = Depends(get_db),
) -> GenerationRunRead:
    return code_generator.get_run(session, project_id, run_id)
