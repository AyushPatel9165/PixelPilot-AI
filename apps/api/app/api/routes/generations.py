"""Code-generation endpoints: run, list latest, fetch by id."""

from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.exceptions import ProjectNotFoundError
from app.db.database import get_db
from app.models.project import Project
from app.schemas.common import ErrorResponse
from app.schemas.generation import GeneratedFileRead, GenerationRunRead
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
    response_model=GenerationRunRead | None,
    responses={
        **ERROR_RESPONSES,
        404: {
            "model": ErrorResponse,
            "description": "Project not found",
        },
    },
    summary="Get the latest code-generation run (null when none exists yet)",
)
def get_latest_generation(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> GenerationRunRead | None:
    run = code_generator.get_latest_run(session, project_id)
    if run is None:
        return None
    return run


_MAX_PREVIEW_BYTES = 512 * 1024


@router.get(
    "/{project_id}/generation/file",
    response_model=GeneratedFileRead,
    responses={
        **ERROR_RESPONSES,
        404: {
            "model": ErrorResponse,
            "description": "Project or generated file not found",
        },
        413: {
            "model": ErrorResponse,
            "description": "File is too large to preview",
        },
    },
    summary="Read one generated source file",
    description=(
        "Returns the UTF-8 contents of a single file under the project's "
        "generated-artifact root for the code preview panel. The path is "
        "resolved and confined to that root — traversal outside it is a404."
    ),
)
def read_generated_file(
    project_id: UUID,
    path: str = Query(min_length=1, max_length=512),
    session: Session = Depends(get_db),
) -> GeneratedFileRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    root = (code_generator.GENERATED_ROOT / str(project_id)).resolve()
    target = (root / path).resolve()
    # Confine reads to the project artifact root (blocks ../ traversal).
    if not target.is_relative_to(root) or not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Generated file not found.",
        )
    size = target.stat().st_size
    if size > _MAX_PREVIEW_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File is too large to preview.",
        )
    content = target.read_bytes().decode("utf-8", errors="replace")
    return GeneratedFileRead(path=path, content=content, size_bytes=size)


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
