"""Export & delivery endpoints (Screen 10).

Downloads are built from the real local artifacts: the generated source
tree as a ZIP, and a JSON project archive containing the project record,
analyses, design manifests, generation runs and QA reports.
"""

import io
import json
import zipfile
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import (
    ExportRequiresGenerationError,
    ProjectNotFoundError,
)
from app.db.database import get_db
from app.models.analysis import Analysis
from app.models.design_manifest import DesignManifest
from app.models.generation import GenerationRun
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.common import ErrorResponse
from app.services.code_generator import GENERATED_ROOT

router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project not found"},
    409: {
        "model": ErrorResponse,
        "description": "No generated source exists yet (run code generation)",
    },
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}

# Never ship these with a source export.
_EXCLUDED_DIRS = {"node_modules", "dist", ".git", "__pycache__"}
_EXCLUDED_SUFFIXES = {".db", ".db-wal", ".db-shm"}


def _load_project(session: Session, project_id: UUID) -> Project:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)
    return project


@router.get(
    "/{project_id}/export/source.zip",
    responses={
        **ERROR_RESPONSES,
        200: {"content": {"application/zip": {}}, "description": "Source archive"},
    },
    summary="Download the generated application source (ZIP)",
    description=(
        "Streams the generated project (configs, src, README, .gitignore) "
        "as a ZIP ready for `git init` and push. Build output and "
        "dependencies are excluded."
    ),
)
def export_source(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> Response:
    _load_project(session, project_id)
    root = GENERATED_ROOT / str(project_id)
    if not root.is_dir() or not (root / "package.json").is_file():
        raise ExportRequiresGenerationError(project_id)

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(root.rglob("*")):
            if not path.is_file():
                continue
            relative = path.relative_to(root)
            if any(part in _EXCLUDED_DIRS for part in relative.parts):
                continue
            if path.suffix in _EXCLUDED_SUFFIXES:
                continue
            archive.write(path, arcname=str(relative))
    payload = buffer.getvalue()
    filename = f"{project_id}-source.zip"
    return Response(
        content=payload,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(payload)),
        },
    )


@router.get(
    "/{project_id}/export/archive.json",
    responses={
        **ERROR_RESPONSES,
        200: {
            "content": {"application/json": {}},
            "description": "Project archive",
        },
    },
    summary="Download the full project archive (JSON)",
    description=(
        "One JSON document with the project record, all analyses, design "
        "manifest versions, code-generation runs and QA reports — the "
        "complete delivery trail."
    ),
)
def export_archive(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> Response:
    project = _load_project(session, project_id)

    analyses = session.execute(
        select(Analysis)
        .where(Analysis.project_id == project_id)
        .order_by(Analysis.created_at.asc())
    ).scalars()
    manifests = session.execute(
        select(DesignManifest)
        .where(DesignManifest.project_id == project_id)
        .order_by(DesignManifest.version.asc())
    ).scalars()
    generations = session.execute(
        select(GenerationRun)
        .where(GenerationRun.project_id == project_id)
        .order_by(GenerationRun.created_at.asc())
    ).scalars()
    qa_runs = session.execute(
        select(QARun)
        .where(QARun.project_id == project_id)
        .order_by(QARun.created_at.asc())
    ).scalars()

    def iso(value) -> str | None:
        return value.isoformat() if value is not None else None

    document = {
        "schema": "pixelpilot.project-archive/1",
        "exported_at": project.updated_at.isoformat(),
        "project": {
            "id": str(project.id),
            "name": project.name,
            "description": project.description,
            "status": project.status,
            "source_type": project.source_type,
            "source_url": project.source_url,
            "figma_file_url": project.figma_file_url,
            "figma_connection_status": project.figma_connection_status,
            "preferred_theme": project.preferred_theme,
            "selected_devices": project.selected_devices,
            "fidelity_preference": project.fidelity_preference,
            "created_at": iso(project.created_at),
            "updated_at": iso(project.updated_at),
        },
        "analyses": [
            {
                "id": str(row.id),
                "mode": row.mode,
                "fixture_id": row.fixture_id,
                "status": row.status,
                "attempt": row.attempt_number,
                "progress": row.progress,
                "error_code": row.error_code,
                "created_at": iso(row.created_at),
                "finished_at": iso(row.finished_at),
                "result": row.result,
            }
            for row in analyses
        ],
        "design_manifests": [
            {
                "id": str(row.id),
                "version": row.version,
                "status": row.status,
                "content_hash": row.content_hash,
                "source_kind": row.source_kind,
                "source_id": row.source_id,
                "created_at": iso(row.created_at),
                "manifest": row.manifest_payload,
            }
            for row in manifests
        ],
        "generation_runs": [
            {
                "id": str(row.id),
                "status": row.status,
                "manifest_version": row.manifest_version,
                "file_count": row.file_count,
                "files": row.files,
                "error_code": row.error_code,
                "error_message": row.error_message,
                "created_at": iso(row.created_at),
                "finished_at": iso(row.finished_at),
            }
            for row in generations
        ],
        "qa_runs": [
            {
                "id": str(row.id),
                "status": row.status,
                "passed_count": row.passed_count,
                "failed_count": row.failed_count,
                "skipped_count": row.skipped_count,
                "fix_attempts": row.fix_attempts,
                "fixes_applied": row.fixes_applied,
                "checks": row.checks,
                "created_at": iso(row.created_at),
                "finished_at": iso(row.finished_at),
            }
            for row in qa_runs
        ],
    }
    payload = json.dumps(document, indent=2, ensure_ascii=False).encode("utf-8")
    filename = f"{project_id}-archive.json"
    return Response(
        content=payload,
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(payload)),
        },
    )
