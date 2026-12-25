"""Design + delivery validation checklist — the agent's report card.

Aggregates the real artifacts (analysis, manifest, Figma payload, code
generation, QA) into a well-formatted pass/warning/fail checklist so a
delivery can be verified at a glance. Pure read-only inspection.
"""

import re
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.services import code_generator, layout_engine
from app.core.exceptions import DesignManifestNotFoundError, ProjectNotFoundError
from app.models.analysis import Analysis
from app.models.design_manifest import DesignManifest
from app.models.generation import GenerationRun
from app.models.project import Project
from app.models.qa import QARun
from app.services.figma_payload_service import build_figma_payload

# CSS accepts #rgb, #rgba, #rrggbb and #rrggbbaa (alpha) — real
# sites (stripe) ship 8-digit hex, which is a valid color.
_HEX_RE = re.compile(
    r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$"
)
_REALISTIC_FRAME_WIDTHS = {1440, 768, 390}


def _entry(check_id: str, label: str, status: str, detail: str) -> dict:
    return {"id": check_id, "label": label, "status": status, "detail": detail}


def _unwrap(node, default=None):
    """Analysis results wrap values as {provenance, value, ...}."""
    if isinstance(node, dict) and "provenance" in node and "value" in node:
        return node["value"]
    return default if node is None else node


def _latest(session: Session, model, project_id: UUID):
    return session.execute(
        select(model)
        .where(model.project_id == project_id)
        .order_by(model.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()


def build_design_validation(session: Session, project_id: UUID) -> dict:
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    checks: list[dict] = []

    # ──1. Website analysis ──
    analysis = _latest(session, Analysis, project_id)
    if analysis is None:
        checks.append(_entry(
            "analysis_complete", "Website analysis completed", "failed",
            "No analysis run yet — start the pipeline.",
        ))
    elif analysis.status != "completed":
        checks.append(_entry(
            "analysis_complete", "Website analysis completed", "failed",
            f"Latest analysis status: {analysis.status}.",
        ))
    else:
        result = analysis.result or {}
        sections = _unwrap(result.get("sections"), []) or []
        colors = _unwrap(result.get("colors"), []) or []
        checks.append(_entry(
            "analysis_complete", "Website analysis completed", "passed",
            f"{len(sections)} sections, {len(colors)} colors extracted "
            f"(mode: {analysis.mode}).",
        ))

    # ──2. Design manifest ──
    manifest_row = session.execute(
        select(DesignManifest)
        .where(DesignManifest.project_id == project_id)
        .order_by(DesignManifest.version.desc())
        .limit(1)
    ).scalar_one_or_none()
    if manifest_row is None:
        checks.append(_entry(
            "design_manifest", "Design manifest generated", "failed",
            "No manifest yet — run the design-system stage.",
        ))
        manifest = None
    else:
        manifest = manifest_row.manifest_payload or {}
        extraction = manifest.get("extraction") or {}
        missing = extraction.get("missing_fields") or []
        checks.append(_entry(
            "design_manifest", "Design manifest generated", "passed",
            f"Version {manifest_row.version}"
            + (f"; {len(missing)} field(s) inferred and disclosed: "
               f"{', '.join(missing)}." if missing else "; all fields observed."),
        ))

        # Freshness: a completed analysis NEWER than the manifest means the
        # manifest (and the Figma payload built from it) no longer matches
        # the latest website content — surface it so the design system can
        # be regenerated instead of silently shipping mixed sources.
        newest_analysis = _latest(session, Analysis, project_id)
        if newest_analysis is not None and newest_analysis.status == "completed":
            if newest_analysis.created_at > manifest_row.created_at:
                checks.append(_entry(
                    "design_matches_latest_analysis",
                    "Design system matches the latest analysis",
                    "warning",
                    "A newer website analysis exists than the design manifest "
                    "— regenerate the design system so frames and copy follow "
                    "the latest analysis.",
                ))
            else:
                checks.append(_entry(
                    "design_matches_latest_analysis",
                    "Design system matches the latest analysis",
                    "passed",
                    f"Manifest v{manifest_row.version} is current with the "
                    "latest analysis.",
                ))

    # ──3. Color tokens (realistic, valid hex) ──
    styles = (manifest or {}).get("styles") or {}
    color_entries = styles.get("colors") or []
    invalid = [
        c.get("value") for c in color_entries
        if not isinstance(c.get("value"), str) or not _HEX_RE.match(c["value"])
    ]
    if len(color_entries) < 3:
        checks.append(_entry(
            "color_tokens", "Color tokens valid", "failed",
            f"Only {len(color_entries)} color(s) extracted — need at least 3.",
        ))
    elif invalid:
        checks.append(_entry(
            "color_tokens", "Color tokens valid", "failed",
            f"Invalid hex value(s): {', '.join(str(v) for v in invalid[:4])}.",
        ))
    else:
        checks.append(_entry(
            "color_tokens", "Color tokens valid", "passed",
            f"{len(color_entries)} colors, all valid CSS hex "
            "(#rgb / #rrggbb / #rrggbbaa).",
        ))

    # ──4. Typography ──
    typography = styles.get("typography") or []
    if not typography:
        checks.append(_entry(
            "typography", "Typography extracted", "failed",
            "No typography entries in the manifest.",
        ))
    else:
        found: set[str] = set()
        for entry in typography:
            if not isinstance(entry, dict):
                continue
            nested = entry.get("typography")
            family = (
                (nested or {}).get("font_family")
                if isinstance(nested, dict)
                else None
            ) or entry.get("family") or entry.get("font_family")
            if family:
                found.add(str(family))
        families = sorted(found)
        if families:
            checks.append(_entry(
                "typography",
                "Typography extracted",
                "passed",
                f"{len(typography)} styles across {len(families)} "
                f"famil(ies): {', '.join(families[:3])}.",
            ))
        else:
            checks.append(_entry(
                "typography",
                "Typography extracted",
                "warning",
                f"{len(typography)} style(s) observed, but no font family names were declared.",
            ))

    # ──5. Spacing / radius disclosure (static analysis limits) ──
    if manifest is None:
        checks.append(_entry(
            "spacing_disclosure", "Spacing & radius disclosed", "failed",
            "No manifest to inspect.",
        ))
    else:
        missing = ((manifest.get("extraction") or {}).get("missing_fields")) or []
        relevant = [f for f in missing if f in
                    {"spacing_scale", "border_radius", "shadows", "layout_metrics"}]
        if relevant:
            checks.append(_entry(
                "spacing_disclosure", "Spacing & radius disclosed", "warning",
                "Not observable by static analysis — built-in scale applied "
                f"and disclosed: {', '.join(relevant)}.",
            ))
        else:
            checks.append(_entry(
                "spacing_disclosure", "Spacing & radius disclosed", "passed",
                "Spacing scale, radii and layout metrics observed in the source.",
            ))

    # ──6. Figma payload ──
    payload = None
    if manifest_row is None:
        checks.append(_entry(
            "figma_payload", "Figma payload well-formatted", "failed",
            "No manifest — payload cannot be built.",
        ))
    else:
        try:
            payload = build_figma_payload(session, project_id)
        except DesignManifestNotFoundError:
            payload = None
        if payload is None:
            checks.append(_entry(
                "figma_payload", "Figma payload well-formatted", "failed",
                "Payload build returned nothing.",
            ))
        elif payload.get("schema") != "pixelpilot.figma-payload/1":
            checks.append(_entry(
                "figma_payload", "Figma payload well-formatted", "failed",
                f"Unexpected schema: {payload.get('schema')!r}.",
            ))
        else:
            checks.append(_entry(
                "figma_payload", "Figma payload well-formatted", "passed",
                "Schema pixelpilot.figma-payload/1 with manifest v"
                f"{payload.get('manifest_version')} linkage.",
            ))

    # ──7. Frame dimensions (realistic numbers) ──
    frames = (payload or {}).get("frames") or []
    if payload is None or not frames:
        checks.append(_entry(
            "frame_dimensions", "Frame dimensions realistic", "failed",
            "No frames in the payload.",
        ))
    else:
        bad = [f for f in frames if f.get("width") not in _REALISTIC_FRAME_WIDTHS]
        empty_sections = [f for f in frames if not f.get("sections")]
        if bad:
            checks.append(_entry(
                "frame_dimensions", "Frame dimensions realistic", "failed",
                "Frame width(s) outside the design breakpoints "
                f"(1440/768/390): "
                + ", ".join(f"{f.get('name')}={f.get('width')}" for f in bad[:3])
                + ".",
            ))
        elif empty_sections:
            checks.append(_entry(
                "frame_dimensions", "Frame dimensions realistic", "failed",
                f"{len(empty_sections)} frame(s) have no sections.",
            ))
        else:
            detail = "; ".join(
                f"{f.get('name')}: {f.get('width')}px, {len(f.get('sections') or [])} sections"
                for f in frames[:3]
            )
            checks.append(_entry(
                "frame_dimensions", "Frame dimensions realistic", "passed", detail + ".",
            ))

    # ──8. Payload tokens (enforce manifest-to-payload typography consistency) ──
    tokens = (payload or {}).get("tokens") or {}
    token_colors = tokens.get("colors") or []
    font = tokens.get("font")
    font_provenance = tokens.get("font_provenance")
    manifest_fonts: set[str] = set()
    for entry in typography:
        if not isinstance(entry, dict):
            continue
        nested = entry.get("typography")
        fam = (nested or {}).get("font_family") if isinstance(nested, dict) else None
        fam = fam or entry.get("family") or entry.get("font_family")
        if fam:
            manifest_fonts.add(str(fam))

    if payload is None:
        checks.append(_entry(
            "payload_tokens", "Payload tokens complete", "failed",
            "No payload to inspect.",
        ))
    elif font and manifest_fonts and str(font) not in manifest_fonts:
        checks.append(_entry(
            "payload_tokens", "Payload tokens complete", "failed",
            f"Manifest/payload mismatch: payload claims font '{font}' which is "
            f"not in manifest ({', '.join(sorted(manifest_fonts))}).",
        ))
    elif font and not manifest_fonts:
        checks.append(_entry(
            "payload_tokens", "Payload tokens complete", "failed",
            f"Manifest/payload mismatch: payload claims font '{font}' but the "
            "manifest contains no typography family entries.",
        ))
    elif len(token_colors) < 3 or not font:
        checks.append(_entry(
            "payload_tokens", "Payload tokens complete", "failed",
            f"{len(token_colors)} token colors, font={'set' if font else 'missing'} "
            f"(provenance: {font_provenance or 'unavailable'}) — need ≥3 colors and an observed/documented font.",
        ))
    else:
        checks.append(_entry(
            "payload_tokens", "Payload tokens complete", "passed",
            f"{len(token_colors)} colors · font {font} (provenance: {font_provenance or 'observed'}).",
        ))

    # ──9. Buttons ──
    buttons = (payload or {}).get("buttons") or []
    if payload is None:
        checks.append(_entry(
            "buttons_extracted", "Buttons extracted", "failed",
            "No payload to inspect.",
        ))
    elif not buttons:
        checks.append(_entry(
            "buttons_extracted", "Buttons extracted", "warning",
            "No button components detected in the reference.",
        ))
    else:
        labels = ", ".join(
            (
                str(b.get("label") or b.get("text") or "?")
                if isinstance(b, dict)
                else str(b)
            )
            for b in buttons[:3]
        )
        checks.append(_entry(
            "buttons_extracted", "Buttons extracted", "passed",
            f"{len(buttons)} button(s): {labels}.",
        ))

    # ──10. Code generation (and freshness against manifest version) ──
    generation = _latest(session, GenerationRun, project_id)
    if generation is None or generation.status != "completed" or generation.file_count < 1:
        checks.append(_entry(
            "code_generated", "Code generated", "failed",
            "No completed generation run yet.",
        ))
    elif manifest_row is not None and generation.manifest_version != manifest_row.version:
        checks.append(_entry(
            "code_generated", "Code generated", "warning",
            f"{generation.file_count} files generated from stale manifest "
            f"v{generation.manifest_version} (latest is v{manifest_row.version}) — regenerate code.",
        ))
    else:
        checks.append(_entry(
            "code_generated", "Code generated", "passed",
            f"{generation.file_count} files, manifest v{generation.manifest_version}.",
        ))

    # ──11. QA validation (separate scope from delivery checklist) ──
    qa = _latest(session, QARun, project_id)
    qa_summary: dict | None = None
    if qa is None or qa.status != "completed":
        checks.append(_entry(
            "qa_validation", "QA validation passed", "failed",
            "No completed QA run yet.",
        ))
    else:
        qa_total = len(qa.checks or [])
        qa_summary = {
            "scope": "qa",
            "passed": qa.passed_count,
            "failed": qa.failed_count,
            "skipped": qa.skipped_count,
            "total": qa_total,
            "fix_attempts": qa.fix_attempts,
        }
        if qa.failed_count > 0:
            checks.append(_entry(
                "qa_validation", "QA validation passed", "failed",
                f"{qa.failed_count} of {qa_total} QA checks failed.",
            ))
        elif qa.passed_count < 1:
            checks.append(_entry(
                "qa_validation", "QA validation passed", "failed",
                "QA completed with no passing checks recorded.",
            ))
        elif qa.skipped_count > 0:
            checks.append(_entry(
                "qa_validation", "QA validation passed", "passed",
                f"{qa.passed_count}/{qa_total} QA checks passed "
                f"({qa.skipped_count} skipped — not counted as passed)"
                + (f", auto-fix attempts {qa.fix_attempts}." if qa.fix_attempts else "."),
            ))
        else:
            checks.append(_entry(
                "qa_validation", "QA validation passed", "passed",
                f"{qa.passed_count}/{qa_total} QA checks passed"
                + (f", auto-fix attempts {qa.fix_attempts}." if qa.fix_attempts else "."),
            ))

    from app.services.source_classifier import classify_source

    source_classification = classify_source(
        project.source_url or "", fallback_reference=project.name
    )

    capture_error = layout_engine.error(str(project_id))
    if capture_error:
        checks.append(_entry("visual_match", "Output matches website", "failed",
                             f"Website layout was not captured, output is a template: {capture_error}"))

    # Visual match: only when a real layout was captured for this project.
    if layout_engine.load(str(project_id)) is not None:
        dist = code_generator.GENERATED_ROOT / str(project_id) / "dist"
        if not (dist / "index.html").is_file():
            checks.append(_entry("visual_match", "Output matches website", "skipped",
                                 "Generated app is not built yet; run QA."))
        else:
            try:
                scores = layout_engine.visual_score(str(project_id), dist)
                lowest = min(v["similarity"] for v in scores.values())
                text = min(v["text_coverage"] for v in scores.values())
                status = ("passed" if lowest >= 85 and text >= 95
                          else "warning" if lowest >= 60 else "failed")
                detail = "; ".join(
                    f"{k}: {v['similarity']}% visual, {v['text_coverage']}% text"
                    for k, v in scores.items())
                checks.append(_entry("visual_match", "Output matches website", status, detail))
            except Exception as exc:  # noqa: BLE001
                checks.append(_entry("visual_match", "Output matches website", "failed",
                                     f"Comparison could not run: {exc}"[:300]))

    passed = sum(1 for c in checks if c["status"] == "passed")
    warning = sum(1 for c in checks if c["status"] == "warning")
    failed = sum(1 for c in checks if c["status"] == "failed")
    skipped = sum(1 for c in checks if c["status"] == "skipped")
    unverified = sum(1 for c in checks if c["status"] == "unverified")

    # Authoritative delivery status: failed overrides warnings; warnings prevent
    # an unqualified "passed" status.
    if failed > 0:
        final_status = "failed"
    elif warning > 0:
        final_status = "completed_with_warnings"
    else:
        final_status = "passed"

    return {
        "schema": "pixelpilot.design-validation/1",
        "project_id": str(project_id),
        "project_name": project.name,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "status": final_status,
        "scope": "delivery",
        "source_classification": source_classification,
        "qa_summary": qa_summary,
        "summary": {
            "passed": passed,
            "warning": warning,
            "failed": failed,
            "skipped": skipped,
            "unverified": unverified,
            "total": len(checks),
        },
        "checks": checks,
    }


def render_validation_markdown(report: dict) -> str:
    """Well-formatted Markdown rendering of a validation report."""
    icon = {
        "passed": "✅",
        "warning": "⚠️",
        "failed": "❌",
        "skipped": "⏭️",
        "unverified": "❔",
    }
    status_label = {
        "passed": "PASSED",
        "completed_with_warnings": "COMPLETED WITH WARNINGS",
        "failed": "FAILED",
    }.get(report["status"], report["status"].upper())
    lines = [
        "# PixelPilot Design Validation",
        "",
        f"- **Project:** {report['project_name']}",
        f"- **Generated:** {report['generated_at']}",
        f"- **Delivery Status:** {status_label}",
        "",
        "| # | Check | Status | Detail |",
        "|---|-------|--------|--------|",
    ]
    for index, check in enumerate(report["checks"], start=1):
        detail = check["detail"].replace("|", "\\|")
        lines.append(
            f"| {index} | {check['label']} | "
            f"{icon.get(check['status'], '•')} {check['status']} | {detail} |"
        )
    summary = report["summary"]
    lines += [
        "",
        f"**Summary:** {summary['passed']} passed · "
        f"{summary['warning']} warning(s) · {summary['failed']} failed · "
        f"{summary.get('skipped', 0)} skipped · {summary.get('unverified', 0)} unverified "
        f"of {summary['total']} checks.",
        "",
    ]
    return "\n".join(lines)
