"""Regression tests for PixelPilot AI analysis accuracy using GitHub profile fixture."""

from __future__ import annotations

import asyncio
import uuid
from types import SimpleNamespace

import httpx

from app.schemas.analysis import AnalysisResult
from app.services.design_system_service import build_manifest
from app.services.figma_payload_service import build_figma_payload
from app.services.website_analyzer import (
    build_analysis_payload,
    verify_asset_urls,
)


def _validated_payload(**kwargs) -> dict:
    raw = build_analysis_payload(
        GITHUB_PROFILE_URL,
        GITHUB_PROFILE_URL,
        200,
        GITHUB_PROFILE_FIXTURE_HTML,
        **kwargs,
    )
    return {"schema_version": 1, "mode": "restricted_live", **raw}

GITHUB_PROFILE_URL = "https://github.com/AyushPatel9165"

GITHUB_PROFILE_FIXTURE_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <title>AyushPatel9165 (Ayush Patel) · GitHub</title>
  <meta name="description" content="Aspiring AI/ML Engineer | Data Science &amp; Generative AI" />
  <style>
    :root {
      --shadow-floating-medium: #25292e14;
      --color-ansi-cyan: #1b7c83;
      --bgColor-default: #0d1117;
      --fgColor-default: #f0f6fc;
      --borderColor-default: #30363d;
      --button-primary-bgColor-rest: #238636;
    }
    body { background-color: var(--bgColor-default); color: var(--fgColor-default); }
    .card { border-color: var(--borderColor-default); box-shadow: 0 4px 12px var(--shadow-floating-medium); }
    .btn-primary { background-color: var(--button-primary-bgColor-rest); color: #ffffff; }
    .overlay { background-color: rgba(1, 4, 9, 0.4); }
    .ansi { color: var(--color-ansi-cyan); }
    .dup-bg { background-color: rgb(13, 17, 23); }
    .dup-btn { background-color: #238636; }
  </style>
</head>
<body>
  <header class="AppHeader">
    <a href="#start-of-content">Skip to content</a>
    <h2>Navigation Menu</h2>
    <nav aria-label="Global">
      <a href="/">Homepage</a>
      <a href="/features">Products</a>
      <a href="/pricing">Pricing</a>
      <a href="/login?return_to=https%3A%2F%2Fgithub.com%2FAyushPatel9165" class="btn">Sign in</a>
      <a href="/signup" class="btn">Sign up</a>
    </nav>
    <img src="https://github.githubassets.com/assets/platform-025c223913033b6d.webp" alt="" width="240" height="150" />
  </header>

  <main>
    <div class="h-card vcard-details">
      <img src="https://avatars.githubusercontent.com/u/221748228?v=4" alt="Ayush Patel avatar" width="260" height="260" />
      <h1>Ayush Patel AyushPatel9165</h1>
      <p>Aspiring AI/ML Engineer | Data Science &amp; Generative AI</p>
      <button type="button" class="btn">Follow</button>
      <a href="https://ayush-dev-portfolio-psi.vercel.app/">Portfolio</a>
    </div>

    <dialog aria-modal="true" aria-label="Block or report AyushPatel9165">
      <h1>Block or report AyushPatel9165</h1>
      <button type="button">Block user</button>
      <button type="button">Report abuse</button>
    </dialog>

    <article class="markdown-body" id="readme">
      <h2>About Me</h2>
      <p>Hello! I'm Ayush Patel, Data Engineer &amp; AI/ML Developer.</p>
      <img src="https://github.com/AyushPatel9165/AyushPatel9165/raw/main/profile-summary-card-output/default/3-stats.svg" alt="Stats" />
      <img src="https://camo.githubusercontent.com/banner-diagram.gif" alt="Architecture diagram" />
    </article>

    <ol class="pinned-items-list">
      <li class="pinned-item-list-item">
        <h2>Pinned</h2>
        <a class="repo" href="/AyushPatel9165/rag-agent">rag-agent</a>
        <a class="repo" href="/AyushPatel9165/etl-pipeline">etl-pipeline</a>
        <a class="repo" href="/AyushPatel9165/pixel-pilot">pixel-pilot</a>
      </li>
    </ol>
  </main>

  <footer class="footer">
    <a href="/site/terms">Terms</a>
    <a href="/site/privacy">Privacy</a>
  </footer>
</body>
</html>
"""


def _mock_browser_result() -> dict:
    return {
        "status": "verified",
        "skip_reason": None,
        "responsive": [
            {
                "viewport": {"provenance": "observed", "value": {"width_px": 1440, "height_px": 900}, "method": "playwright-computed"},
                "navigation_visible": {"provenance": "observed", "value": True, "method": "playwright-computed"},
                "horizontal_overflow": {"provenance": "observed", "value": False, "method": "playwright-computed"},
                "visible_heading_count": {"provenance": "observed", "value": 4, "method": "playwright-computed"},
                "viewport_label": "desktop",
                "screenshot_url": "/api/v1/projects/p1/analyses/a1/screenshots/desktop",
                "document_width_px": 1440,
                "document_height_px": 3200,
                "content_width_px": 1280,
                "section_spacings_px": [16.0, 24.0, 32.0],
                "grid_columns": [2, 3],
                "typography_summary": {
                    "heading_font_size_px": 26.0,
                    "heading_line_height_px": 32.0,
                    "body_font_size_px": 14.0,
                    "body_line_height_px": 21.0,
                },
                "console_error_count": 1,
                "failed_request_count": 1,
                "status": "verified",
                "skip_reason": None,
            },
            {
                "viewport": {"provenance": "observed", "value": {"width_px": 768, "height_px": 1024}, "method": "playwright-computed"},
                "navigation_visible": {"provenance": "observed", "value": True, "method": "playwright-computed"},
                "horizontal_overflow": {"provenance": "observed", "value": False, "method": "playwright-computed"},
                "visible_heading_count": {"provenance": "observed", "value": 4, "method": "playwright-computed"},
                "viewport_label": "tablet",
                "screenshot_url": "/api/v1/projects/p1/analyses/a1/screenshots/tablet",
                "document_width_px": 768,
                "document_height_px": 3600,
                "content_width_px": 720,
                "section_spacings_px": [16.0, 24.0],
                "grid_columns": [2],
                "typography_summary": {
                    "heading_font_size_px": 24.0,
                    "heading_line_height_px": 30.0,
                    "body_font_size_px": 14.0,
                    "body_line_height_px": 21.0,
                },
                "console_error_count": 1,
                "failed_request_count": 1,
                "status": "verified",
                "skip_reason": None,
            },
            {
                "viewport": {"provenance": "observed", "value": {"width_px": 390, "height_px": 844}, "method": "playwright-computed"},
                "navigation_visible": {"provenance": "observed", "value": True, "method": "playwright-computed"},
                "horizontal_overflow": {"provenance": "observed", "value": False, "method": "playwright-computed"},
                "visible_heading_count": {"provenance": "observed", "value": 4, "method": "playwright-computed"},
                "viewport_label": "mobile",
                "screenshot_url": "/api/v1/projects/p1/analyses/a1/screenshots/mobile",
                "document_width_px": 390,
                "document_height_px": 4200,
                "content_width_px": 358,
                "section_spacings_px": [12.0, 16.0],
                "grid_columns": [1],
                "typography_summary": {
                    "heading_font_size_px": 22.0,
                    "heading_line_height_px": 28.0,
                    "body_font_size_px": 14.0,
                    "body_line_height_px": 20.0,
                },
                "console_error_count": 1,
                "failed_request_count": 1,
                "status": "verified",
                "skip_reason": None,
            },
        ],
        "layout": [
            {
                "viewport": {"provenance": "observed", "value": {"width_px": 1440, "height_px": 900}, "method": "playwright-computed"},
                "document_size": {"provenance": "observed", "value": {"width_px": 1440, "height_px": 3200}, "method": "playwright-computed"},
                "horizontal_overflow": {"provenance": "observed", "value": False, "method": "playwright-computed"},
                "spacing_px": {"provenance": "observed", "value": [16.0, 24.0, 32.0], "method": "playwright-computed"},
            }
        ],
        "console_errors": ["error: Failed to load resource: 404"],
        "failed_requests": [
            "404 https://github.com/AyushPatel9165/AyushPatel9165/raw/main/profile-summary-card-output/default/3-stats.svg"
        ],
        "computed_colors": [
            ("rgb(240, 246, 252)", "color"),
            ("rgb(13, 17, 23)", "background-color"),
            ("rgb(35, 134, 54)", "cta-background"),
        ],
        "computed_fonts": ["Mona Sans VF", "Mona Sans"],
        "loaded_font_faces": [
            {"family": "Mona Sans VF", "status": "loaded", "weight": "400", "style": "normal"}
        ],
        "computed_typography": {
            "font_sizes_px": [14.0, 26.0],
            "font_weights": [400, 600],
            "line_heights_px": [21.0, 32.0],
            "letter_spacings": ["normal", "-0.02em"],
            "hierarchy": [
                {
                    "category": "heading",
                    "selector": "h1",
                    "font_family": "Mona Sans VF",
                    "font_size_px": 26.0,
                    "font_weight": 600,
                    "line_height": "32px",
                    "letter_spacing": "-0.02em",
                    "provenance": "observed",
                    "source": "playwright-computed",
                }
            ],
        },
    }


def test_github_profile_content_classification_separates_chrome_and_owned():
    payload = _validated_payload(browser_result=_mock_browser_result())
    result = AnalysisResult.model_validate(payload)

    sections = {s.heading.value: s for s in result.sections.value}
    assert sections["Navigation Menu"].content_scope == "platform_chrome"
    assert sections["Navigation Menu"].classification == "github_global_navigation"
    assert sections["Block or report AyushPatel9165"].content_scope == "platform_chrome"
    assert sections["Block or report AyushPatel9165"].classification == "github_account_controls"

    assert sections["Ayush Patel AyushPatel9165"].content_scope == "website_owned"
    assert sections["Ayush Patel AyushPatel9165"].classification == "github_profile"
    assert sections["About Me"].content_scope == "website_owned"
    assert sections["About Me"].classification == "github_readme"
    assert sections["Pinned"].content_scope == "website_owned"
    assert sections["Pinned"].classification == "github_repository_cards"

    nav_by_label = {n.label.value: n for n in result.navigation.value}
    assert nav_by_label["Terms"].classification == "github_footer"
    assert nav_by_label["Terms"].content_scope == "platform_chrome"
    assert nav_by_label["Sign in"].classification == "github_account_controls"
    assert nav_by_label["Portfolio"].content_scope == "website_owned"


def test_github_profile_color_deduplication_and_shadow_syntax_exclusion():
    payload = _validated_payload(browser_result=_mock_browser_result())
    result = AnalysisResult.model_validate(payload)
    colors = result.colors.value

    # No duplicate normalized_value entries.
    norms = [c.normalized_value for c in colors]
    assert len(norms) == len(set(norms))

    # Shadow, overlay, and ANSI syntax colors must NOT be assigned semantic roles.
    by_norm = {c.normalized_value: c for c in colors}
    assert by_norm["rgba(37, 41, 46, 0.078)"].is_shadow is True
    assert by_norm["rgba(37, 41, 46, 0.078)"].role == "decorative"
    assert by_norm["rgba(1, 4, 9, 0.4)"].is_overlay is True
    assert by_norm["rgba(1, 4, 9, 0.4)"].role == "decorative"
    assert by_norm["#1b7c83"].is_syntax_color is True
    assert by_norm["#1b7c83"].role == "decorative"

    # Computed browser styles validate background, text, and CTA.
    assert by_norm["#0d1117"].role == "background"
    assert by_norm["#0d1117"].computed_validated is True
    assert by_norm["#f0f6fc"].role == "text"
    assert by_norm["#238636"].role == "cta"


def test_github_profile_typography_resolves_computed_and_explains_source():
    payload = _validated_payload(browser_result=_mock_browser_result())
    result = AnalysisResult.model_validate(payload)
    typo = result.typography.value

    assert "Mona Sans VF" in typo.resolved_font_families
    assert 14.0 in typo.font_sizes_px.value
    assert 26.0 in typo.font_sizes_px.value
    assert 400 in typo.font_weights.value
    assert 600 in typo.font_weights.value
    assert any(f.family == "Mona Sans VF" and f.status == "loaded" for f in typo.loaded_font_faces)
    assert typo.source_summary is not None
    assert "Playwright computed browser styles" in typo.source_summary


def test_github_profile_component_deduplication_and_dialog_repo_detection():
    payload = _validated_payload(browser_result=_mock_browser_result())
    result = AnalysisResult.model_validate(payload)
    comp_types = {c.component_type for c in result.controls.components}

    assert "dialog" in comp_types
    assert "repository_card" in comp_types
    assert "profile_action" in comp_types

    # Repeated repo cards (3 links with class="repo") are grouped into 1 pattern with occurrences == 3.
    repo_patterns = [c for c in result.controls.components if c.component_type == "repository_card"]
    assert len(repo_patterns) == 1
    assert repo_patterns[0].occurrences == 3
    assert result.controls.raw_element_count > result.controls.unique_pattern_count


def test_asset_verification_cap_priority_and_status_distinction(monkeypatch):
    monkeypatch.setattr("app.services.website_analyzer.is_safe_url", lambda _: True)
    seen_requests: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        u = str(request.url)
        seen_requests.append(u)
        if "3-stats.svg" in u:
            return httpx.Response(404)
        if "blocked" in u:
            return httpx.Response(403)
        return httpx.Response(200, headers={"content-type": "image/svg+xml"})

    async def _run() -> dict:
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as client:
            urls = [
                "https://avatars.githubusercontent.com/u/221748228?v=4",
                "https://github.com/AyushPatel9165/AyushPatel9165/raw/main/profile-summary-card-output/default/3-stats.svg",
                "https://avatars.githubusercontent.com/u/221748228?v=4",
                "https://example.org/blocked.png",
                "https://github.githubassets.com/assets/platform-025c223913033b6d.webp",
            ]
            return await verify_asset_urls(client, urls, max_verified_assets=3)

    res = asyncio.run(_run())
    assert res["https://avatars.githubusercontent.com/u/221748228?v=4"]["status"] == "verified"
    assert res["https://avatars.githubusercontent.com/u/221748228?v=4"]["http_status"] == 200
    assert res["https://avatars.githubusercontent.com/u/221748228?v=4"]["final_url"] == "https://avatars.githubusercontent.com/u/221748228?v=4"
    assert res["https://github.com/AyushPatel9165/AyushPatel9165/raw/main/profile-summary-card-output/default/3-stats.svg"]["status"] == "broken"
    assert res["https://example.org/blocked.png"]["status"] == "blocked"
    assert res["https://github.githubassets.com/assets/platform-025c223913033b6d.webp"]["status"] == "unverified"
    # Duplicate avatar URL was only requested once.
    assert seen_requests.count("https://avatars.githubusercontent.com/u/221748228?v=4") == 1

    # Verify build_analysis_payload prioritizes website_owned assets and marks 404 from browser as broken.
    payload = _validated_payload(
        browser_result=_mock_browser_result(),
        max_verified_assets=2,
    )
    result = AnalysisResult.model_validate(payload)
    assets_by_url = {a.normalized_url: a for a in result.assets.value}
    stats_svg = assets_by_url[
        "https://github.com/AyushPatel9165/AyushPatel9165/raw/main/profile-summary-card-output/default/3-stats.svg"
    ]
    assert stats_svg.verification_status == "broken"
    assert stats_svg.http_status == 404
    assert result.assets.value[0].content_scope == "website_owned"
    assert result.metrics is not None
    assert result.metrics.asset_verification_cap == 2
    assert result.metrics.asset_verification_cap_reached is True
    assert any(w.code == "asset_verification_cap_reached" for w in result.warnings)


def test_responsive_evidence_and_manifest_excludes_github_chrome():
    payload = _validated_payload(browser_result=_mock_browser_result())
    result = AnalysisResult.model_validate(payload)
    assert len(result.responsive.value) == 3
    desktop = result.responsive.value[0]
    assert desktop.content_width_px == 1280
    assert desktop.section_spacings_px == [16.0, 24.0, 32.0]
    assert desktop.grid_columns == [2, 3]
    assert desktop.typography_summary is not None
    assert desktop.typography_summary.heading_font_size_px == 26.0

    fake_project = SimpleNamespace(id=uuid.uuid4(), name="GitHub — AyushPatel9165")
    fake_analysis = SimpleNamespace(id=uuid.uuid4(), result=payload)
    manifest = build_manifest(fake_project, fake_analysis)

    section_names = {n.name for n in manifest.nodes if n.node_type == "SECTION"}
    assert "Navigation Menu" not in section_names
    assert "Block or report AyushPatel9165" not in section_names
    assert "Ayush Patel AyushPatel9165" in section_names
    assert "About Me" in section_names
    assert "Pinned" in section_names

    component_names = {c.name for c in manifest.components}
    assert "button/sign-in" not in component_names
    assert "button/block-user" not in component_names
    assert "button/follow" in component_names
    assert "spacing_scale" not in manifest.missing_fields
    assert all(c.value.startswith("#") for c in manifest.styles.colors)
    _ = build_figma_payload
