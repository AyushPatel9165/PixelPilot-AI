from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate
from app.services import project_service

router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project not found"},
    409: {"model": ErrorResponse, "description": "Conflicting data"},
    422: {"model": ErrorResponse, "description": "Request validation failed"},
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


@router.post(
    "",
    response_model=ProjectRead,
    status_code=status.HTTP_201_CREATED,
    responses={**ERROR_RESPONSES, 201: {"description": "Project created"}},
    summary="Create a project",
    description=(
        "Creates a draft project. If both a website URL and screenshots are provided, "
        "the URL is the primary source and screenshot metadata is retained."
    ),
)
def create_project(
    payload: ProjectCreate,
    session: Session = Depends(get_db),
) -> ProjectRead:
    return project_service.create_project(session, payload)


@router.get(
    "",
    response_model=PaginatedResponse[ProjectRead],
    responses=ERROR_RESPONSES,
    summary="List projects",
)
def list_projects(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    session: Session = Depends(get_db),
) -> PaginatedResponse[ProjectRead]:
    return project_service.list_projects(session, page, page_size)


@router.get(
    "/{project_id}",
    response_model=ProjectRead,
    responses=ERROR_RESPONSES,
    summary="Get a project",
)
def get_project(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> ProjectRead:
    return project_service.get_project(session, project_id)


@router.patch(
    "/{project_id}",
    response_model=ProjectRead,
    responses=ERROR_RESPONSES,
    summary="Update project metadata",
    description=(
        "Updates only fields included in the request. Set website_url to null to clear it; "
        "description and screenshots can be cleared with null."
    ),
)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    session: Session = Depends(get_db),
) -> ProjectRead:
    return project_service.update_project(session, project_id, payload)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        204: {"description": "Project deleted"},
        **ERROR_RESPONSES,
    },
    summary="Delete a project",
)
def delete_project(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> Response:
    project_service.delete_project(session, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
