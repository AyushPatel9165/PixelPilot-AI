import hashlib
import json
import time
import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from app.core.exceptions import (
    DesignManifestNotFoundError,
    DesignManifestValidationError,
    ProjectNotFoundError,
)
from app.core.logging import logger
from app.models.design_manifest import DesignManifest
from app.models.project import Project
from app.schemas.design_manifest import (
    DesignManifest as DesignManifestSchema,
)
from app.schemas.design_manifest import (
    ManifestImportResponse,
    ManifestVersionList,
    ManifestVersionSummary,
)


def _require_project(session: Session, project_id: uuid.UUID) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    return project


def validate_manifest(
    session: Session,
    project_id: uuid.UUID,
    manifest: DesignManifestSchema,
) -> DesignManifestSchema:
    _require_project(session, project_id)
    if manifest.project_id is not None and manifest.project_id != project_id:
        raise DesignManifestValidationError(
            [
                {
                    "loc": ["project_id"],
                    "msg": "Manifest project_id does not match the requested project.",
                    "type": "value_error",
                }
            ]
        )
    return manifest


def _content_hash(manifest: DesignManifestSchema) -> str:
    payload = manifest.model_dump(mode="json")
    payload["project_id"] = None
    canonical = json.dumps(
        payload,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
    )
    if len(canonical.encode("utf-8")) > 2 * 1024 * 1024:
        raise DesignManifestValidationError(
            [
                {
                    "loc": [],
                    "msg": "Design manifest exceeds the 2 MB resource limit.",
                    "type": "value_error",
                }
            ]
        )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _to_summary(record: DesignManifest) -> ManifestVersionSummary:
    return ManifestVersionSummary(
        id=record.id,
        project_id=record.project_id,
        version=record.version,
        content_hash=record.content_hash,
        source_kind=record.source_kind,
        source_id=record.source_id,
        status=record.status,
        created_at=record.created_at,
    )


def _to_import_response(
    record: DesignManifest,
    manifest: DesignManifestSchema,
    duplicate: bool,
) -> ManifestImportResponse:
    return ManifestImportResponse(
        id=record.id,
        project_id=record.project_id,
        version=record.version,
        duplicate=duplicate,
        content_hash=record.content_hash,
        manifest=manifest,
        created_at=record.created_at,
    )


def import_manifest(
    session: Session,
    project_id: uuid.UUID,
    manifest: DesignManifestSchema,
) -> tuple[ManifestImportResponse, bool]:
    _require_project(session, project_id)
    if manifest.project_id is not None and manifest.project_id != project_id:
        raise DesignManifestValidationError(
            [
                {
                    "loc": ["project_id"],
                    "msg": "Manifest project_id does not match the requested project.",
                    "type": "value_error",
                }
            ]
        )

    normalized = manifest.model_copy(
        update={"project_id": project_id},
        deep=True,
    )
    normalized = DesignManifestSchema.model_validate(normalized)
    content_hash = _content_hash(normalized)

    for attempt in range(5):
        existing = session.scalar(
            select(DesignManifest).where(
                DesignManifest.project_id == project_id,
                DesignManifest.content_hash == content_hash,
            )
        )
        if existing is not None:
            existing_payload = DesignManifestSchema.model_validate(
                existing.manifest_payload
            )
            logger.info(
                "Duplicate design manifest import project=%s manifest=%s version=%s",
                project_id,
                existing.id,
                existing.version,
            )
            return _to_import_response(existing, existing_payload, True), False

        latest_version = session.scalar(
            select(func.max(DesignManifest.version)).where(
                DesignManifest.project_id == project_id
            )
        )
        record = DesignManifest(
            id=uuid.uuid4(),
            project_id=project_id,
            version=(latest_version or 0) + 1,
            content_hash=content_hash,
            source_kind=normalized.source.kind,
            source_id=normalized.source.source_id,
            status=normalized.extraction.status,
            manifest_payload=normalized.model_dump(mode="json"),
        )
        session.add(record)
        try:
            session.commit()
            session.refresh(record)
            logger.info(
                "Imported design manifest project=%s manifest=%s version=%s",
                project_id,
                record.id,
                record.version,
            )
            return _to_import_response(record, normalized, False), True
        except (IntegrityError, OperationalError):
            session.rollback()
            time.sleep(min(0.05 * (attempt + 1), 0.20))

            existing = session.scalar(
                select(DesignManifest).where(
                    DesignManifest.project_id == project_id,
                    DesignManifest.content_hash == content_hash,
                )
            )
            if existing is not None:
                existing_payload = DesignManifestSchema.model_validate(
                    existing.manifest_payload
                )
                logger.info(
                    "Duplicate design manifest import after conflict "
                    "project=%s manifest=%s version=%s",
                    project_id,
                    existing.id,
                    existing.version,
                )
                return _to_import_response(existing, existing_payload, True), False

            if attempt == 4:
                raise


def list_manifests(
    session: Session,
    project_id: uuid.UUID,
) -> ManifestVersionList:
    _require_project(session, project_id)
    records = session.scalars(
        select(DesignManifest)
        .where(DesignManifest.project_id == project_id)
        .order_by(DesignManifest.version.desc(), DesignManifest.created_at.desc())
    ).all()
    return ManifestVersionList(
        items=[_to_summary(record) for record in records],
        total=len(records),
    )


def get_latest_manifest(
    session: Session,
    project_id: uuid.UUID,
) -> ManifestImportResponse:
    _require_project(session, project_id)
    record = session.scalar(
        select(DesignManifest)
        .where(DesignManifest.project_id == project_id)
        .order_by(DesignManifest.version.desc(), DesignManifest.created_at.desc())
        .limit(1)
    )
    if record is None:
        raise DesignManifestNotFoundError(project_id)
    manifest = DesignManifestSchema.model_validate(record.manifest_payload)
    return _to_import_response(record, manifest, False)


def get_manifest(
    session: Session,
    project_id: uuid.UUID,
    manifest_id: uuid.UUID,
) -> ManifestImportResponse:
    _require_project(session, project_id)
    record = session.scalar(
        select(DesignManifest).where(
            DesignManifest.id == manifest_id,
            DesignManifest.project_id == project_id,
        )
    )
    if record is None:
        raise DesignManifestNotFoundError(project_id, manifest_id)
    manifest = DesignManifestSchema.model_validate(record.manifest_payload)
    return _to_import_response(record, manifest, False)
