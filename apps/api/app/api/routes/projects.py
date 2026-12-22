import re
import shutil
import uuid
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.exceptions import ProjectNotFoundError
from app.db.database import get_db
from app.models.project import Project
from app.schemas.common import ErrorResponse, PaginatedResponse
from app.schemas.project import (
    MAX_SCREENSHOT_COUNT,
    MAX_SCREENSHOT_SIZE_BYTES,
    ProjectCreate,
    ProjectRead,
    ProjectUpdate,
    ScreenshotMetadata,
)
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
    # Per-project local files go with the row: generated build output
    # (~90 MB with dependencies) and uploaded screenshots. Without this
    # the data directory grows without bound (disk-exhaustion incident).
    base = Path(__file__).resolve().parents[3] / "data"
    shutil.rmtree(base / "generated" / str(project_id), ignore_errors=True)
    shutil.rmtree(base / "screenshots" / str(project_id), ignore_errors=True)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


_SCREENSHOT_DIR = Path(__file__).resolve().parents[3] / "data" / "screenshots"
_UPLOAD_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
}
_SVG_FORBIDDEN = (
    "<script",
    "javascript:",
    "onload=",
    "onerror=",
    "onclick=",
    "<foreignobject",
    "<iframe",
    "<embed",
    "<object",
    "<use",
    "<animate",
    "<!entity",
    "<!doctype",
    "<?xml-stylesheet",
)


def _clean_upload_name(raw: str | None, ext: str) -> str:
    name = Path((raw or "").replace("\\", "/")).name.strip()
    name = re.sub(r"[\x00-\x1f]", "", name)[:255].strip()
    return name or f"screenshot{ext}"


def _reject_dangerous_svg(data: bytes) -> None:
    """Conservative SVG gate: reject active/external content outright."""
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="SVG screenshots must be UTF-8 encoded.",
        ) from exc
    lowered = text.lower()
    for token in _SVG_FORBIDDEN:
        if token in lowered:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"SVG rejected: contains disallowed content ({token.strip('<!').strip()}).",
            )


@router.post(
    "/{project_id}/screenshots/upload",
    response_model=ScreenshotMetadata,
    status_code=status.HTTP_201_CREATED,
    responses={
        **ERROR_RESPONSES,
        201: {"description": "Screenshot stored"},
        413: {"model": ErrorResponse, "description": "File exceeds the20 MB limit"},
    },
    summary="Upload a reference screenshot (binary)",
    description=(
        "Stores the actual image bytes locally (zero-cost, gitignored data "
        "directory) and appends a screenshot record with a file_url. PNG, "
        "JPEG, WebP and SVG up to20 MB; SVGs with active content are "
        "rejected. The project keeps at most5 screenshots."
    ),
)
async def upload_screenshot(
    project_id: UUID,
    file: UploadFile = File(...),
    session: Session = Depends(get_db),
) -> ScreenshotMetadata:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    existing = list(project.screenshot_metadata or [])
    media_type = (file.content_type or "").lower()
    ext = _UPLOAD_TYPES.get(media_type)
    if ext is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Unsupported image type. Use PNG, JPEG, WebP or SVG.",
        )

    data = await file.read(MAX_SCREENSHOT_SIZE_BYTES + 1)
    if len(data) > MAX_SCREENSHOT_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Screenshot exceeds the20 MB limit.",
        )
    if not data:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Uploaded file is empty.",
        )
    if media_type == "image/svg+xml":
        _reject_dangerous_svg(data)

    clean_name = _clean_upload_name(file.filename, ext)
    # A create-time metadata record for the same file gets upgraded in place
    # (name + size match); otherwise this is a new screenshot.
    match_index = next(
        (
            index
            for index, item in enumerate(existing)
            if item.get("id") is None
            and item.get("name") == clean_name
            and item.get("size") == len(data)
        ),
        None,
    )
    if match_index is None and len(existing) >= MAX_SCREENSHOT_COUNT:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"A project keeps at most {MAX_SCREENSHOT_COUNT} screenshots.",
        )

    screenshot_id = uuid.uuid4().hex
    directory = _SCREENSHOT_DIR / str(project_id)
    directory.mkdir(parents=True, exist_ok=True)
    (directory / f"{screenshot_id}{ext}").write_bytes(data)

    entry = {
        "id": screenshot_id,
        "name": clean_name,
        "type": media_type,
        "size": len(data),
        "file_url": f"/api/v1/projects/{project_id}/screenshots/{screenshot_id}/file",
    }
    if match_index is not None:
        upgraded = existing[:]
        upgraded[match_index] = entry
        project.screenshot_metadata = upgraded
    else:
        project.screenshot_metadata = existing + [entry]
    session.commit()
    return ScreenshotMetadata.model_validate(entry)


@router.get(
    "/{project_id}/screenshots/{screenshot_id}/file",
    responses={
        **ERROR_RESPONSES,
        404: {"model": ErrorResponse, "description": "Screenshot not found"},
    },
    summary="Serve stored screenshot bytes",
)
def serve_screenshot_file(
    project_id: UUID,
    screenshot_id: str,
    session: Session = Depends(get_db),
) -> FileResponse:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    entry = next(
        (
            item
            for item in (project.screenshot_metadata or [])
            if item.get("id") == screenshot_id
        ),
        None,
    )
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenshot not found.",
        )
    ext = _UPLOAD_TYPES.get(str(entry.get("type", "")), "")
    stored = _SCREENSHOT_DIR / str(project_id) / f"{screenshot_id}{ext}"
    if not stored.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenshot file not found.",
        )
    return FileResponse(
        stored,
        media_type=str(entry.get("type", "application/octet-stream")),
        filename=str(entry.get("name") or stored.name),
    )


@router.delete(
    "/{project_id}/screenshots/{screenshot_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        204: {"description": "Screenshot deleted"},
        **ERROR_RESPONSES,
    },
    summary="Delete a stored screenshot",
)
def delete_screenshot(
    project_id: UUID,
    screenshot_id: str,
    session: Session = Depends(get_db),
) -> Response:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    existing = list(project.screenshot_metadata or [])
    kept = [item for item in existing if item.get("id") != screenshot_id]
    if len(kept) == len(existing):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screenshot not found.",
        )
    ext = _UPLOAD_TYPES.get(
        str(next(item for item in existing if item.get("id") == screenshot_id).get("type", "")),
        "",
    )
    stored = _SCREENSHOT_DIR / str(project_id) / f"{screenshot_id}{ext}"
    if stored.is_file():
        stored.unlink()
    project.screenshot_metadata = kept
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
