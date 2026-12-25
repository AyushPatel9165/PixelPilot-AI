"""Export & delivery endpoints (Screen 10).

Downloads are built from the real local artifacts: the generated source
tree as a ZIP, and a JSON project archive containing the project record,
analyses, design manifests, generation runs and QA reports.
"""

import io
import json
import re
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
from app.services.design_validation import build_design_validation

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
_EXCLUDED_SUFFIXES = {".db", ".db-wal", ".db-shm", ".pem", ".key", ".p12", ".pfx"}


def _is_secret_or_env_file(filename: str) -> bool:
    lowered = filename.lower()
    if lowered == ".env.example":
        return False
    return lowered == ".env" or lowered.startswith(".env.")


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
            if path.suffix.lower() in _EXCLUDED_SUFFIXES:
                continue
            if _is_secret_or_env_file(path.name):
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
        "manifest versions, code-generation runs, QA reports and the "
        "design-validation checklist (every check with status and reason) — "
        "the complete delivery trail."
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
        # The full delivery checklist: every design-validation check with its
        # status and reason, so the exported archive is self-verifying.
        "design_validation": build_design_validation(session, project_id),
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


def _agent_readme(project, report: dict, has_payload: bool) -> str:
    payload_note = (
        "- `figma/payload.json` — the exact, well-formatted payload the "
        "plugin renders from (schema `pixelpilot.figma-payload/1`)."
        if has_payload
        else "- `figma/payload.json` — unavailable (no design manifest yet)."
    )
    return f"""# PixelPilot AI — Agent Deliverable

Generated for **{project.name}** at {report['generated_at']}.

This bundle was produced end-to-end from a single website reference:
analysis → design system → Figma payload → code → QA.

## Contents

- `code/` — the full generated frontend (App Router, static route).
- `figma/payload.json` — Figma-ready component payload.
- `figma/README.md` — how to render the frames inside Figma (plugin).
- `reports/VALIDATION.md` — the design + delivery checklist (human-readable).
- `reports/validation.json` — the same report as JSON.

## Run the code

```bash
cd code
npm install
npm run dev     # http://localhost:5173
```

## Render in Figma

See `figma/README.md`. The Figma REST API is **read-only** for design
content, so frames are created through the bundled PixelPilot Figma
plugin — `figma/payload.json` is the exact data it renders.

## Validation status

**{report['status'].upper()}** — {report['summary']['passed']} passed ·
{report['summary']['warning']} warning(s) · {report['summary']['failed']}
failed of {report['summary']['total']} checks. Details in
`reports/VALIDATION.md`.

{payload_note}
"""


def _figma_plugin_readme(project) -> str:
    return f"""# Rendering this payload in Figma

The Figma REST API and the Figma connector are **read-only** for design
content — frames cannot be created through the API. PixelPilot therefore
ships a Figma plugin that renders the payload locally inside your file.

## Steps

1. Open Figma → open your design file.
2. Run the **PixelPilot** plugin (`tools/figma-plugin` in the project
   repo): Plugins → Development → Import plugin from manifest.
3. With the PixelPilot API running, the plugin fetches this project's
   payload automatically:
   `GET /api/v1/projects/{project.id}/figma/payload`
   (or paste `payload.json` from this folder if the plugin asks for a file).
4. The plugin creates one editable frame per payload frame at its real
   width —1440 /768 /390 — with sections, tokens, typography and buttons.

## Auto bridge (zero clicks per project)

Tick **"Auto-render new projects (bridge)"** in the plugin once. It then
polls `GET /api/v1/figma/bridge/feed` every5s and renders any newer
payload by itself — keep the plugin open and every completed project
lands in Figma automatically. The last rendered key is stored in the
file's plugin data, so nothing is ever rendered twice. The feed only
serves a payload once the project's **delivery validation checklist
passes** (analysis → manifest → tokens → payload → frames → code + QA);
until then it reports `validation: "failed"` with no payload — Figma
only ever receives validated output.

## Reference

- Project: {project.name}
- Payload schema: `pixelpilot.figma-payload/1`
- Frames: desktop / tablet / mobile — edit anything after import; frames
  are ordinary Figma frames, not flattened images.
"""


@router.get(
    "/{project_id}/export/agent.zip",
    responses={**ERROR_RESPONSES, 200: {"content": {"application/zip": {}}}},
    summary="Download the agent delivery bundle (ZIP)",
    description=(
        "The one-zip handoff: generated `code/`, `figma/payload.json` + "
        "plugin instructions, `reports/VALIDATION.md` checklist and the "
        "JSON validation report."
    ),
)
def export_agent_bundle(
    project_id: UUID,
    session: Session = Depends(get_db),
) -> Response:
    project = _load_project(session, project_id)
    root = GENERATED_ROOT / str(project_id)
    if not (root / "package.json").exists():
        raise ExportRequiresGenerationError(
            "code has not been generated for this project yet"
        )

    from app.services.design_validation import (
        build_design_validation,
        render_validation_markdown,
    )
    from app.services.figma_payload_service import build_figma_payload

    report = build_design_validation(session, project_id)
    try:
        payload = build_figma_payload(session, project_id)
    except Exception:  # noqa: BLE001 - bundle must not fail on payload build
        payload = None

    payload_json = json.dumps(payload, indent=2) if payload else "{}"
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(
            "README.md", _agent_readme(project, report, payload is not None)
        )
        archive.writestr("reports/validation.json",
                         json.dumps(report, indent=2))
        archive.writestr("reports/VALIDATION.md",
                         render_validation_markdown(report))
        archive.writestr("figma/payload.json", payload_json)
        archive.writestr("figma/README.md", _figma_plugin_readme(project))
        for path in root.rglob("*"):
            if not path.is_file():
                continue
            relative = path.relative_to(root)
            if any(part in _EXCLUDED_DIRS for part in relative.parts):
                continue
            if path.suffix in _EXCLUDED_SUFFIXES:
                continue
            archive.write(path, arcname=str(Path("code") / relative))

    slug = re.sub(r"[^a-z0-9]+", "-", project.name.lower()).strip("-")[:40]
    filename = f"pixelpilot-agent-{slug or project_id}.zip"
    payload_bytes = buffer.getvalue()
    return Response(
        content=payload_bytes,
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(payload_bytes)),
        },
    )
