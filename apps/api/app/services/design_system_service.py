"""Generate a versioned design manifest from a completed analysis.

The generator reads the latest completed ``AnalysisResult`` for a project
and projects it into the existing ``DesignManifest`` schema — the same
schema, versioning and deduplication infrastructure used by manual
imports (``design_manifest_service``). No parallel manifest system is
introduced.

Provenance discipline:

* Values literally present in the source (colors, typography, buttons,
  assets, sections) are marked ``observed``.
* Semantic role assignments (which observed color is the background,
  which is the brand color) are marked ``inferred`` with a confidence.
* Anything static markup cannot prove (spacing scale, radii, shadows,
  responsive behaviour) is recorded in ``missing_fields`` instead of
  being invented.
"""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlsplit

from sqlalchemy.orm import Session

from app.core.exceptions import (
    DesignSystemRequiresAnalysisError,
    ProjectNotFoundError,
)
from app.core.logging import logger
from app.models.project import Project
from app.schemas.design_manifest import (
    DesignManifest as DesignManifestSchema,
)
from app.schemas.design_manifest import ManifestImportResponse
from app.services import design_manifest_service
from app.services.analysis_service import AnalysisService

GENERATOR_TOOL = "pixelpilot-static-analyzer"

_MISSING_FIELDS = [
    "spacing_scale",
    "border_radius",
    "shadows",
    "layout_metrics",
    "responsive_breakpoints",
]


# --------------------------------------------------------------------- helpers


def _observed() -> dict[str, Any]:
    return {"state": "observed"}


def _inferred(confidence: float, source_field: str | None = None) -> dict[str, Any]:
    payload: dict[str, Any] = {"state": "inferred", "confidence": confidence}
    if source_field:
        payload["source_field"] = source_field
    return payload


def _unavailable(reason: str) -> dict[str, Any]:
    return {"state": "unavailable", "reason": reason}


def _coerce_weight(value: object) -> int | None:
    """Accept numeric weights and the CSS keywords bold/normal."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return int(value)
    text = str(value).strip().lower()
    if text in ("bold", "normal"):
        return 700 if text == "bold" else 400
    try:
        return int(text)
    except ValueError:
        return None


def _value(observation: Any) -> Any:
    """Unwrap an AnalysisResult observation into its plain value."""
    if not isinstance(observation, dict):
        return None
    if observation.get("provenance") == "unavailable":
        return None
    return observation.get("value")


def _parse_color(value: str) -> tuple[float, float, float] | None:
    cleaned = value.strip().lower()
    match = re.fullmatch(r"#([0-9a-f]{3}|[0-9a-f]{6})", cleaned)
    if match:
        hex_part = match.group(1)
        if len(hex_part) == 3:
            hex_part = "".join(char * 2 for char in hex_part)
        return (
            int(hex_part[0:2], 16) / 255,
            int(hex_part[2:4], 16) / 255,
            int(hex_part[4:6], 16) / 255,
        )
    match = re.match(r"rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)", cleaned)
    if match:
        return tuple(int(group) / 255 for group in match.groups())  # type: ignore[return-value]
    return None


def _luminance(rgb: tuple[float, float, float]) -> float:
    red, green, blue = rgb
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue


def _saturation(rgb: tuple[float, float, float]) -> float:
    return max(rgb) - min(rgb)


def _slug(value: str, fallback: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:48] or fallback


def _safe_source_url(url: Any) -> str | None:
    if not isinstance(url, str):
        return None
    parsed = urlsplit(url)
    if parsed.scheme.lower() not in {"http", "https"}:
        return None
    if parsed.username or parsed.password:
        return None
    return url


# --------------------------------------------------------------- manifest build


def build_manifest(project: Project, analysis: Any) -> DesignManifestSchema:
    """Project an ``Analysis`` row (with a completed result) into a manifest."""
    result: dict[str, Any] = analysis.result
    metadata = result.get("metadata", {})
    source_block = result.get("source", {})

    title = _value(metadata.get("title")) or project.name or "Analyzed page"
    inspected_at = _value(source_block.get("inspected_at"))
    extracted_at = (
        inspected_at
        if isinstance(inspected_at, str)
        else datetime.now(timezone.utc).isoformat()
    )

    warnings = [
        f"[{w.get('code')}] {w.get('message')}"
        for w in result.get("warnings", [])
        if isinstance(w, dict) and w.get("code") and w.get("message")
    ]
    warnings.extend(
        [
            "Static analysis cannot observe spacing, radii, shadows or "
            "responsive behaviour; these fields are recorded as missing.",
        ]
    )

    # -- colors ---------------------------------------------------------
    color_observations = _value(result.get("colors")) or []
    observed_colors: list[tuple[str, str, int, dict[str, Any]]] = []
    seen_norm_colors: set[str] = set()
    for sample in color_observations:
        if (
            sample.get("is_transparent") is True
            or sample.get("is_shadow") is True
            or sample.get("is_overlay") is True
            or sample.get("is_syntax_color") is True
        ):
            continue
        raw_norm = str(sample.get("normalized_value") or "").strip().lower()
        if raw_norm in ("rgba(0, 0, 0, 0)", "transparent"):
            continue
        raw_val = _value(sample.get("value"))
        # Prefer normalized hex value so DesignManifest color tokens are always valid CSS hex.
        if raw_norm.startswith("#"):
            value = raw_norm
        elif isinstance(raw_val, str) and raw_val.strip().startswith("#"):
            value = raw_val.strip().lower()
        else:
            rgb_parsed = _parse_color(raw_norm or str(raw_val or ""))
            if rgb_parsed is not None:
                r, g, b = (round(c * 255) for c in rgb_parsed)
                value = f"#{r:02x}{g:02x}{b:02x}"
            else:
                value = raw_val
        prop = _value(sample.get("css_property")) or "unknown"
        usage = _value(sample.get("usage_count")) or 0
        dedup_key = raw_norm or (value.strip().lower() if isinstance(value, str) else "")
        if not dedup_key or dedup_key in seen_norm_colors:
            continue
        seen_norm_colors.add(dedup_key)
        if isinstance(value, str) and value.strip().startswith("#"):
            observed_colors.append((value.strip(), str(prop), int(usage), sample))
    observed_colors.sort(key=lambda item: item[2], reverse=True)

    color_styles: list[dict[str, Any]] = []
    color_variables: list[dict[str, Any]] = []
    assigned: dict[str, str] = {}  # hex/rgb value -> style name
    used_names: set[str] = set()

    def _register(value: str, prop: str, usage: int, name: str, provenance: dict) -> None:
        base = name
        index = 2
        while name in used_names:
            name = f"{base}-{index}"
            index += 1
        used_names.add(name)
        assigned[value] = name
        color_styles.append(
            {
                "name": name,
                "value": value,
                "color_space": prop,
                "provenance": provenance,
            }
        )
        color_variables.append(
            {
                "name": name,
                "variable_type": "COLOR",
                "value": value,
                "modes": {},
                "provenance": provenance,
            }
        )

    # Prefer validated semantic roles from the analyzer first.
    role_to_token = {
        "background": "color/background",
        "text": "color/text",
        "primary": "color/brand",
        "secondary": "color/secondary",
        "accent": "color/accent",
        "border": "color/border",
        "cta": "color/cta",
    }
    for value, prop, usage, sample in observed_colors:
        role = sample.get("role")
        if role in role_to_token and role_to_token[role] not in used_names:
            conf = sample.get("confidence")
            prov = (
                _inferred(float(conf), "color")
                if sample.get("provenance") == "inferred" and conf is not None
                else _observed()
            )
            _register(value, prop, usage, role_to_token[role], prov)

    parsed = [(entry[:3], _parse_color(entry[0])) for entry in observed_colors]
    lights = [
        entry
        for entry, rgb in parsed
        if rgb is not None and _luminance(rgb) >= 0.75
    ]
    darks = [
        entry
        for entry, rgb in parsed
        if rgb is not None and _luminance(rgb) <= 0.25
    ]
    saturated = sorted(
        [
            (entry, rgb)
            for entry, rgb in parsed
            if rgb is not None and entry not in lights[:1] and entry not in darks[:1]
        ],
        key=lambda pair: _saturation(pair[1]),
        reverse=True,
    )

    if "color/background" not in used_names and lights:
        value, prop, usage = lights[0]
        _register(value, prop, usage, "color/background", _inferred(0.6, "color"))
    if "color/text" not in used_names and darks:
        value, prop, usage = darks[0]
        _register(value, prop, usage, "color/text", _inferred(0.6, "color"))
    if "color/brand" not in used_names and saturated:
        (value, prop, usage), _ = saturated[0]
        _register(value, prop, usage, "color/brand", _inferred(0.5, "color"))
    palette_index = 1
    for value, prop, usage, _ in observed_colors:
        if value in assigned:
            continue
        _register(value, prop, usage, f"color/palette-{palette_index}", _observed())
        palette_index += 1

    # -- typography -----------------------------------------------------
    typography = _value(result.get("typography")) or {}
    families = [str(f) for f in (_value(typography.get("font_families")) or []) if f]
    sizes = sorted({float(s) for s in (_value(typography.get("font_sizes_px")) or [])})
    weights = sorted(
        {
            w
            for raw_w in (_value(typography.get("font_weights")) or [])
            if (w := _coerce_weight(raw_w)) is not None
        }
    )
    line_heights = sorted(
        {float(h) for h in (_value(typography.get("line_heights_px")) or [])}
    )

    typography_styles: list[dict[str, Any]] = []
    for family in families[:10]:
        typography_styles.append(
            {
                "name": f"font/{_slug(family, 'family')}",
                "typography": {
                    "font_family": family,
                    "font_size": None,
                    "font_weight": None,
                    "line_height": None,
                    "letter_spacing": None,
                    "text_align": None,
                    "style_id": None,
                    "provenance": _observed(),
                },
            }
        )
    primary_family = families[0] if families else None
    for size in sizes[:20]:
        typography_styles.append(
            {
                "name": f"type/{int(size) if size.is_integer() else size}px",
                "typography": {
                    "font_family": primary_family,
                    "font_size": size,
                    "font_weight": weights[0] if weights else None,
                    "line_height": line_heights[0] if line_heights else None,
                    "letter_spacing": None,
                    "text_align": None,
                    "style_id": None,
                    "provenance": _observed(),
                },
            }
        )

    # -- components -----------------------------------------------------
    controls = result.get("controls") or {}
    raw_buttons = _value(controls.get("buttons")) or []
    owned_buttons = [
        b for b in raw_buttons if b.get("content_scope", "website_owned") == "website_owned"
    ]
    buttons = owned_buttons if owned_buttons else raw_buttons
    components: list[dict[str, Any]] = []
    seen_button_names: set[str] = set()
    button_index = 1
    for button in buttons:
        label = _value(button.get("label")) or ""
        name = f"button/{_slug(label, f'button-{button_index}')}"
        while name in seen_button_names:
            name = f"{name}-{button_index}"
            button_index += 1
        seen_button_names.add(name)
        components.append(
            {
                "id": f"component-{_slug(name, f'button-{button_index}')}",
                "name": name,
                "component_set_id": None,
                "variants": [],
                "code_connect": None,
                "provenance": _observed(),
            }
        )

    forms = _value(controls.get("forms")) or []
    field_types: list[str] = []
    for form in forms:
        for field in _value(form.get("fields")) or []:
            field_type = str(_value(field.get("type")) or "text")
            if field_type not in field_types:
                field_types.append(field_type)
    if field_types:
        components.append(
            {
                "id": "component-input-field",
                "name": "input/field",
                "component_set_id": None,
                "variants": [
                    {
                        "id": f"variant-{_slug(field_type, 'text')}",
                        "name": field_type,
                        "properties": {"type": field_type},
                        "provenance": _observed(),
                    }
                    for field_type in field_types[:20]
                ],
                "code_connect": None,
                "provenance": _observed(),
            }
        )

    # -- nodes: one frame with a section child per observed heading -----
    raw_sections = _value(result.get("sections")) or []
    owned_sections = [
        s for s in raw_sections if s.get("content_scope", "website_owned") == "website_owned"
    ]
    sections = owned_sections if owned_sections else raw_sections
    frame_children: list[str] = []
    nodes: list[dict[str, Any]] = [
        {
            "id": "frame-root",
            "parent_id": None,
            "page_id": "page-1",
            "name": str(title)[:255],
            "node_type": "FRAME",
            "visible": True,
            "bounds": None,
            "layout": {
                "mode": "VERTICAL",
                "wrap": None,
                "gap": None,
                "item_spacing": None,
                "padding": None,
                "primary_alignment": None,
                "counter_alignment": None,
                "provenance": _inferred(0.5, "sections"),
            },
            "constraints": None,
                    "fills": (
                        [
                            {
                                "kind": "SOLID",
                                "value": assigned[
                                    next(
                                        value
                                        for value, _, _, _ in observed_colors
                                        if assigned.get(value) == "color/background"
                                    )
                                ]
                                if "color/background" in assigned.values()
                                else None,
                                "opacity": None,
                                "visible": True,
                                "style_id": (
                                    "color/background"
                                    if "color/background" in assigned.values()
                                    else None
                                ),
                                "provenance": _inferred(0.6, "color"),
                            }
                        ]
                        if "color/background" in assigned.values()
                        else []
                    ),
            "strokes": [],
            "effects": [],
            "typography": None,
            "component": None,
            "children": [],
            "asset_ids": [],
            "interactions": [],
            "motion": [],
            "responsive": None,
            "provenance": _observed(),
        }
    ]

    for index, section in enumerate(sections[:50], start=1):
        heading = str(_value(section.get("heading")) or "").strip()
        node_id = f"section-{index}"
        frame_children.append(node_id)
        nodes.append(
            {
                "id": node_id,
                "parent_id": "frame-root",
                "page_id": "page-1",
                "name": (heading or f"Section {index}")[:255],
                "node_type": "SECTION",
                "visible": True,
                "bounds": None,
                "layout": None,
                "constraints": None,
                "fills": [],
                "strokes": [],
                "effects": [],
                "typography": None,
                "component": None,
                "children": [],
                "asset_ids": [],
                "interactions": [],
                "motion": [],
                "responsive": None,
                "provenance": _observed(),
            }
        )
    nodes[0]["children"] = frame_children

    # -- assets ---------------------------------------------------------
    assets: list[dict[str, Any]] = []
    asset_warnings: list[str] = []
    observations = _value(result.get("assets")) or []
    for index, asset in enumerate(observations[:100], start=1):
        src = _value(asset.get("src"))
        if not isinstance(src, str) or not src.strip():
            continue
        src = src.strip()
        lowered = src.lower()
        if lowered.endswith(".svg"):
            kind, fmt = "svg", "svg"
        elif lowered.split("?")[0].endswith((".png", ".jpg", ".jpeg", ".webp", ".gif")):
            kind, fmt = "image", lowered.rsplit(".", 1)[-1]
        else:
            kind, fmt = "other", None

        entry: dict[str, Any] = {
            "id": f"asset-{index}",
            "node_id": None,
            "kind": kind,
            "format": fmt,
            "provenance": _observed(),
        }
        if src.startswith(("http://", "https://")):
            if _safe_source_url(src) is None:
                asset_warnings.append(f"Skipped unsafe asset URL: {src[:100]}")
                continue
            entry["source"] = "external"
            entry["source_url"] = src
            entry["local_reference"] = None
        else:
            # local_reference must be a relative path without leading slash.
            relative = src.lstrip("/")
            if not relative or relative.startswith(".."):
                asset_warnings.append(f"Skipped non-relative asset path: {src[:100]}")
                continue
            entry["source"] = "external"
            entry["source_url"] = None
            entry["local_reference"] = relative
        entry["width"] = None
        entry["height"] = None
        entry["sha256"] = None
        assets.append(entry)

    warnings.extend(asset_warnings)

    # -- assemble -------------------------------------------------------
    final_url = _value(source_block.get("final_url"))
    mode = result.get("mode", "fixture")
    from app.services.source_classifier import classify_source

    missing_fields = list(_MISSING_FIELDS)
    layout_entries = _value(result.get("layout")) or []
    observed_spacings = any(bool(_value(l.get("spacing_px"))) for l in layout_entries if isinstance(l, dict))
    if observed_spacings and "spacing_scale" in missing_fields:
        missing_fields.remove("spacing_scale")
    if any(
        isinstance(r, dict) and r.get("status") == "verified"
        for r in (_value(result.get("responsive")) or [])
    ):
        for field_name in ("layout_metrics", "responsive_breakpoints"):
            if field_name in missing_fields:
                missing_fields.remove(field_name)
    if not families:
        missing_fields.append("typography_font_family")
        warnings.append(
            "No non-generic font family could be observed in accessible CSS; "
            "no font name was fabricated."
        )
    source_meta = classify_source(str(final_url or ""), fallback_reference=project.name)

    payload: dict[str, Any] = {
        "schema_version": "1.0",
        "source": {
            "kind": "other",
            "source_id": f"analysis:{analysis.id}",
            "name": str(title)[:255],
            "source_url": _safe_source_url(final_url),
            "provider": GENERATOR_TOOL,
            "native_metadata": {
                "mode": mode,
                "source_type": source_meta["source_type"],
                "source_identity": source_meta["identity"],
            },
            "provenance": _observed(),
        },
        "project_id": None,
        "extraction": {
            "status": "completed",
            "extracted_at": extracted_at,
            "tool": GENERATOR_TOOL,
            "partial": True,
            "read_calls_used": None,
            "missing_fields": missing_fields,
            "warnings": warnings[:100],
        },
        "pages": [
            {
                "id": "page-1",
                "name": f"Analysis — {str(title)[:200]}",
                "node_type": "PAGE",
                "visible": True,
                "frame_ids": ["frame-root"],
                "provenance": _observed(),
            }
        ],
        "nodes": nodes,
        "components": components,
        "styles": {
            "colors": color_styles,
            "typography": typography_styles,
            "effects": [],
            "grids": [],
            "variables": color_variables,
        },
        "assets": assets,
        "warnings": warnings[:100],
        "missing_fields": missing_fields,
    }
    return DesignManifestSchema.model_validate(payload)


# ----------------------------------------------------------------- entrypoint


def generate_from_analysis(
    session: Session,
    project_id: uuid.UUID,
) -> tuple[ManifestImportResponse, bool]:
    """Build and persist a manifest from the project's latest analysis.

    Returns the import response plus whether a new version was created.
    Re-running after an identical analysis deduplicates to the existing
    version through the shared content-hash infrastructure.
    """
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    analyses = AnalysisService.list_project_analyses(session, project_id)
    completed = next(
        (
            analysis
            for analysis in analyses
            if analysis.status == "completed" and analysis.result
        ),
        None,
    )
    if completed is None:
        raise DesignSystemRequiresAnalysisError(project_id)

    manifest = build_manifest(project, completed)
    response, created = design_manifest_service.import_manifest(
        session, project_id, manifest
    )
    logger.info(
        "Design system generated project=%s analysis=%s version=%s created=%s",
        project_id,
        completed.id,
        response.version,
        created,
    )
    return response, created
