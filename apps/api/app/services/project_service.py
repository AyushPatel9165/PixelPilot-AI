import math
import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from pydantic import ValidationError

from app.core.exceptions import ProjectNotFoundError, ProjectPayloadValidationError
from app.core.logging import logger
from app.models.project import Project
from app.schemas.common import PaginatedResponse
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate


def _to_project_read(project: Project) -> ProjectRead:
    return ProjectRead(
        id=project.id,
        name=project.name,
        description=project.description,
        source_type=project.source_type,
        website_url=project.source_url,
        figma_file_key=project.figma_file_key,
        figma_file_url=project.figma_file_url,
        figma_node_id=project.figma_node_id,
        figma_page_name=project.figma_page_name,
        figma_version=project.figma_version,
        figma_connection_status=project.figma_connection_status,
        screenshots=project.screenshot_metadata,
        target_devices=project.selected_devices,
        theme_preference=project.preferred_theme,
        design_fidelity=project.fidelity_preference,
        status=project.status,
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def _commit(session: Session) -> None:
    try:
        session.commit()
    except SQLAlchemyError:
        session.rollback()
        raise


def create_project(session: Session, payload: ProjectCreate) -> ProjectRead:
    project = Project(
        id=uuid.uuid4(),
        name=payload.name,
        description=payload.description,
        source_type=(
            "figma"
            if payload.figma_file_url or payload.figma_file_key
            else "website_url" if payload.website_url else "screenshot"
        ),
        source_url=payload.website_url,
        screenshot_metadata=[
            screenshot.model_dump() for screenshot in payload.screenshots
        ],
        figma_file_key=payload.figma_file_key,
        figma_file_url=payload.figma_file_url,
        figma_node_id=payload.figma_node_id,
        figma_page_name=payload.figma_page_name,
        figma_version=payload.figma_version,
        figma_connection_status=payload.figma_connection_status,
        selected_devices=list(payload.target_devices),
        preferred_theme=payload.theme_preference,
        fidelity_preference=payload.design_fidelity,
        status="draft",
    )
    session.add(project)
    _commit(session)
    session.refresh(project)
    logger.info("Created project %s", project.id)
    return _to_project_read(project)


def list_projects(
    session: Session,
    page: int,
    page_size: int,
) -> PaginatedResponse[ProjectRead]:
    total = session.scalar(select(func.count()).select_from(Project)) or 0
    projects = session.scalars(
        select(Project)
        .order_by(Project.created_at.desc(), Project.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size),
    ).all()
    return PaginatedResponse[ProjectRead](
        items=[_to_project_read(project) for project in projects],
        page=page,
        page_size=page_size,
        total=total,
        pages=math.ceil(total / page_size) if total else 0,
    )


def get_project(session: Session, project_id: uuid.UUID) -> ProjectRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    return _to_project_read(project)


def update_project(
    session: Session,
    project_id: uuid.UUID,
    payload: ProjectUpdate,
) -> ProjectRead:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    changes = payload.model_dump(exclude_unset=True)
    merged = {
        "name": changes.get("name", project.name),
        "description": changes.get("description", project.description),
        "website_url": changes.get("website_url", project.source_url),
        "figma_file_url": changes.get("figma_file_url", project.figma_file_url),
        "figma_file_key": changes.get("figma_file_key", project.figma_file_key),
        "figma_node_id": changes.get("figma_node_id", project.figma_node_id),
        "figma_page_name": changes.get("figma_page_name", project.figma_page_name),
        "figma_version": changes.get("figma_version", project.figma_version),
        "figma_connection_status": changes.get(
            "figma_connection_status",
            project.figma_connection_status,
        ),
        "screenshots": changes.get("screenshots", project.screenshot_metadata),
        "target_devices": changes.get("target_devices", project.selected_devices),
        "theme_preference": changes.get("theme_preference", project.preferred_theme),
        "design_fidelity": changes.get("design_fidelity", project.fidelity_preference),
    }

    if merged["description"] is None:
        merged["description"] = ""
    if merged["screenshots"] is None:
        merged["screenshots"] = []

    try:
        validated = ProjectCreate.model_validate(merged)
    except ValidationError as exc:
        raise ProjectPayloadValidationError(exc.errors()) from exc
    project.name = validated.name
    project.description = validated.description
    project.source_url = validated.website_url
    project.source_type = (
        "figma"
        if validated.figma_file_url or validated.figma_file_key
        else "website_url" if validated.website_url else "screenshot"
    )
    project.figma_file_url = validated.figma_file_url
    project.figma_file_key = validated.figma_file_key
    project.figma_node_id = validated.figma_node_id
    project.figma_page_name = validated.figma_page_name
    project.figma_version = validated.figma_version
    project.figma_connection_status = validated.figma_connection_status
    project.screenshot_metadata = [
        screenshot.model_dump() for screenshot in validated.screenshots
    ]
    project.selected_devices = list(validated.target_devices)
    project.preferred_theme = validated.theme_preference
    project.fidelity_preference = validated.design_fidelity

    _commit(session)
    session.refresh(project)
    logger.info("Updated project %s", project.id)
    return _to_project_read(project)


def delete_project(session: Session, project_id: uuid.UUID) -> None:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    session.delete(project)
    _commit(session)
    logger.info("Deleted project %s", project_id)
