"""Live Preview: serve the built generated application for in-browser preview."""

from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from fastapi.responses import FileResponse, HTMLResponse
from sqlalchemy.orm import Session

from app.core.exceptions import (
    PreviewRequiresBuildError,
    ProjectNotFoundError,
)
from app.db.database import get_db
from app.models.project import Project
from app.schemas.common import ErrorResponse
from app.services.code_generator import GENERATED_ROOT

router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project or asset not found"},
    409: {
        "model": ErrorResponse,
        "description": "The application has not been built yet (run QA first)",
    },
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


def _dist_root(project_id: UUID) -> Path:
    return GENERATED_ROOT / str(project_id) / "dist"


def _require_project(session: Session, project_id: UUID) -> None:
    if session.get(Project, project_id) is None:
        raise ProjectNotFoundError(project_id)


@router.get(
    "/{project_id}/preview/",
    response_class=HTMLResponse,
    responses=ERROR_RESPONSES,
    summary="Get the built application shell (Live Preview)",
    description=(
        "Serves the production build (dist/index.html) of the generated "
        "application. Returns 409 until a build exists — run Validation & QA "
        "first."
    ),
)
def get_preview_index(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> HTMLResponse:
    _require_project(session, project_id)
    index = _dist_root(project_id) / "index.html"
    if not index.is_file():
        raise PreviewRequiresBuildError(project_id)
    return HTMLResponse(index.read_text(encoding="utf-8"))


@router.get(
    "/{project_id}/preview/{asset_path:path}",
    responses=ERROR_RESPONSES,
    summary="Get a built application asset (Live Preview)",
)
def get_preview_asset(
    project_id: UUID,
    asset_path: str,
    session: Session = Depends(get_db),
) -> FileResponse:
    _require_project(session, project_id)
    dist = _dist_root(project_id)
    if not dist.is_dir():
        raise PreviewRequiresBuildError(project_id)

    # Resolve and confine to dist — no path traversal outside the artifact.
    target = (dist / asset_path).resolve()
    try:
        target.relative_to(dist.resolve())
    except ValueError:
        from app.core.exceptions import AssetNotFoundError

        raise AssetNotFoundError(project_id, asset_path)
    if not target.is_file():
        from app.core.exceptions import AssetNotFoundError

        raise AssetNotFoundError(project_id, asset_path)
    return FileResponse(target)
