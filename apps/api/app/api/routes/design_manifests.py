from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.exceptions import DesignManifestNotFoundError
from app.db.database import get_db
from app.schemas.common import ErrorResponse
from app.schemas.design_manifest import (
    DesignManifest,
    ManifestImportResponse,
    ManifestVersionList,
)
from app.services import design_manifest_service, design_system_service


router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project or manifest not found"},
    422: {"model": ErrorResponse, "description": "Invalid manifest or project ID"},
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}

GENERATE_RESPONSES = {
    **ERROR_RESPONSES,
    409: {
        "model": ErrorResponse,
        "description": "No completed analysis to generate from",
    },
}


@router.post(
    "/{project_id}/manifests/validate",
    response_model=DesignManifest,
    responses=ERROR_RESPONSES,
    summary="Validate a design manifest",
)
def validate_manifest(
    project_id: UUID,
    payload: DesignManifest,
    session: Session = Depends(get_db),
) -> DesignManifest:
    return design_manifest_service.validate_manifest(session, project_id, payload)


@router.post(
    "/{project_id}/manifests",
    response_model=ManifestImportResponse,
    responses=ERROR_RESPONSES,
    summary="Import a design manifest",
)
def import_manifest(
    project_id: UUID,
    payload: DesignManifest,
    http_response: Response,
    session: Session = Depends(get_db),
) -> ManifestImportResponse:
    response, created = design_manifest_service.import_manifest(
        session,
        project_id,
        payload,
    )
    http_response.status_code = (
        status.HTTP_201_CREATED if created else status.HTTP_200_OK
    )
    return response


@router.get(
    "/{project_id}/manifests",
    response_model=ManifestVersionList,
    responses=ERROR_RESPONSES,
    summary="List design manifest versions",
)
def list_manifests(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> ManifestVersionList:
    return design_manifest_service.list_manifests(session, project_id)


@router.get(
    "/{project_id}/manifests/latest",
    response_model=ManifestImportResponse | None,
    responses=ERROR_RESPONSES,
    summary="Get the latest design manifest (null when none exists yet)",
)
def get_latest_manifest(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> ManifestImportResponse | None:
    try:
        return design_manifest_service.get_latest_manifest(session, project_id)
    except DesignManifestNotFoundError:
        # No manifest generated yet: an expected state, not a client error.
        return None


@router.post(
    "/{project_id}/manifests/generate",
    response_model=ManifestImportResponse,
    responses=GENERATE_RESPONSES,
    summary="Generate the design system from the latest analysis",
    description=(
        "Projects the latest completed website analysis into a versioned "
        "design manifest using the shared import/deduplication infrastructure. "
        "Returns 409 when no completed analysis exists yet."
    ),
)
def generate_design_system(
    project_id: UUID,
    http_response: Response,
    session: Session = Depends(get_db),
) -> ManifestImportResponse:
    response, created = design_system_service.generate_from_analysis(
        session, project_id,
    )
    http_response.status_code = (
        status.HTTP_201_CREATED if created else status.HTTP_200_OK
    )
    return response


@router.get(
    "/{project_id}/manifests/{manifest_id}",
    response_model=ManifestImportResponse,
    responses=ERROR_RESPONSES,
    summary="Get a design manifest by ID",
)
def get_manifest(
    project_id: UUID,
    manifest_id: UUID,
    session: Session = Depends(get_db),
) -> ManifestImportResponse:
    return design_manifest_service.get_manifest(session, project_id, manifest_id)
