"""Builds the Figma-import payload from the latest manifest + analysis.

The payload is what the bundled Figma plugin (figma-plugin/) fetches and
renders as real editable frames inside a Figma file — this is how
generation crosses Figma's read-only REST API boundary (plugins can
write; REST cannot).
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import (
    DesignManifestNotFoundError,
    ProjectNotFoundError,
)
from app.models.project import Project
from app.services import layout_engine
from app.services.analysis_service import AnalysisService
from app.services.design_manifest_service import get_latest_manifest

MAX_SECTIONS = 12

# One payload frame per breakpoint — mirrors the reference design's
# Desktop / Tablet / Mobile variants (the Figma plugin renders each as a
# vertical auto-layout, so content reflows at every width).
RESPONSIVE_FRAMES = ((1440, "Desktop"), (768, "Tablet"), (390, "Mobile"))
MAX_SWATCHES = 16


def _observed_value(node: Any, default: Any = None) -> Any:
    """Unwrap the {provenance, value} observation envelope if present."""
    if isinstance(node, dict) and "value" in node and "provenance" in node:
        return node.get("value", default)
    if node is None:
        return default
    return node


def _analysis_content(
    session: Session,
    project_id: UUID,
    not_after: datetime | None = None,
) -> dict[str, Any]:
    """Completed analysis → section bodies and button labels.

    ``not_after`` pairs the content with the manifest it belongs to: only
    analyses created at or before the manifest count. Without this, a
    newer re-analysis mixes with an older manifest (Stripe buttons under
    fixture frame titles) — an incoherent Figma payload.
    """
    analyses = AnalysisService.list_project_analyses(session, project_id)
    completed = next(
        (
            a
            for a in analyses
            if a.status == "completed"
            and a.result
            and (not_after is None or a.created_at <= not_after)
        ),
        None,
    )
    bodies: dict[str, str] = {}
    buttons: list[str] = []
    if completed is None:
        return {"bodies": bodies, "buttons": buttons}

    result = completed.result or {}
    raw_sections = _observed_value(result.get("sections"), []) or []
    owned_sections = [
        s
        for s in raw_sections
        if isinstance(s, dict) and s.get("content_scope", "website_owned") == "website_owned"
    ]
    sections = owned_sections if owned_sections else raw_sections
    for entry in sections:
        if not isinstance(entry, dict):
            continue
        heading = str(_observed_value(entry.get("heading"), "") or "").strip()
        text = str(_observed_value(entry.get("text"), "") or "").strip()
        if heading and text:
            bodies[heading] = text[:600]

    controls = result.get("controls") or {}
    raw_buttons = _observed_value(controls.get("buttons"), []) or []
    owned_buttons = [
        b
        for b in raw_buttons
        if isinstance(b, dict) and b.get("content_scope", "website_owned") == "website_owned"
    ]
    for entry in (owned_buttons if owned_buttons else raw_buttons):
        if not isinstance(entry, dict):
            continue
        label = str(
            _observed_value(entry.get("text"))
            or _observed_value(entry.get("label"))
            or ""
        ).strip()
        if label and label not in buttons:
            buttons.append(label[:60])
    return {"bodies": bodies, "buttons": buttons[:6]}


def _label_from_component(name: str) -> str:
    """'button/explore-features' → 'Explore features'."""
    leaf = name.rsplit("/", 1)[-1]
    return " ".join(part.capitalize() for part in leaf.replace("-", " ").split())


def build_figma_payload(session: Session, project_id: UUID) -> dict[str, Any]:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    manifest_response = get_latest_manifest(session, project_id)
    manifest = manifest_response.manifest.model_dump()

    styles = manifest.get("styles") or {}
    colors = [
        {"name": c.get("name"), "value": c.get("value")}
        for c in (styles.get("colors") or [])
        if c.get("name") and c.get("value")
    ]
    typography = styles.get("typography") or []
    font_family = None
    font_provenance = "unavailable"
    for entry in typography:
        typo_block = entry.get("typography") or {}
        family = typo_block.get("font_family") or None
        if family:
            font_family = family
            prov = typo_block.get("provenance") or {}
            font_provenance = str(prov.get("state") or "observed") if isinstance(prov, dict) else "observed"
            break

    extraction = manifest.get("extraction") or {}
    inferred_fields = [str(f) for f in (extraction.get("missing_fields") or [])]
    payload_warnings: list[str] = []
    if font_family is None:
        payload_warnings.append(
            "No font family was present in the design manifest; payload font is null (no fallback fabricated)."
        )
    if inferred_fields:
        payload_warnings.append(
            f"Inferred/unobserved manifest fields: {', '.join(inferred_fields)}."
        )

    by_id = {
        n.get("id"): n for n in (manifest.get("nodes") or []) if n.get("id")
    }
    section_nodes = [
        n for n in (manifest.get("nodes") or []) if n.get("node_type") == "SECTION"
    ]
    content = _analysis_content(
        session, project_id, not_after=manifest_response.created_at
    )

    def color_value(name_or_value: str | None) -> str | None:
        if not name_or_value:
            return None
        if str(name_or_value).startswith("#"):
            return str(name_or_value)
        for entry in colors:
            if entry["name"] == name_or_value:
                return entry["value"]
        return None

    frames: list[dict[str, Any]] = []
    for page in manifest.get("pages") or []:
        for frame_id in page.get("frame_ids") or []:
            node = by_id.get(frame_id)
            if not node or node.get("node_type") != "FRAME":
                continue
            background = None
            for fill in node.get("fills") or []:
                background = color_value(fill.get("style_id") or fill.get("value"))
                if background:
                    break
            sections = []
            for section in section_nodes[:MAX_SECTIONS]:
                heading = str(section.get("name") or "").strip()
                sections.append(
                    {
                        "name": heading or "Section",
                        "body": content["bodies"].get(heading, ""),
                    }
                )
            base_name = str(
                node.get("name") or page.get("name") or "Frame"
            )
            for width, variant in RESPONSIVE_FRAMES:
                name = (
                    base_name
                    if width == 1440
                    else f"{base_name} · {variant}"
                )
                frames.append(
                    {
                        "name": name,
                        "width": width,
                        "background": background,
                        "sections": sections,
                    }
                )

    # Buttons: analysis-observed labels first, component names as fallback.
    buttons = list(content["buttons"])
    if not buttons:
        for component in manifest.get("components") or []:
            name = str(component.get("name") or "")
            if name.startswith("button/"):
                label = _label_from_component(name)
                if label and label not in buttons:
                    buttons.append(label)
    buttons = buttons[:6]

    captured = layout_engine.figma_layout(str(project_id))

    return {
        **({"layout": captured} if captured else {}),
        "schema": "pixelpilot.figma-payload/1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "project": {"id": str(project.id), "name": project.name},
        "tokens": {
            "colors": colors[:MAX_SWATCHES],
            "font": font_family,
            "font_provenance": font_provenance,
            "inferred_fields": inferred_fields,
        },
        "buttons": buttons,
        "frames": frames,
        "warnings": payload_warnings,
        "manifest_version": manifest_response.version,
    }
