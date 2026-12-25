"""Unit tests for the static HTML analysis payload builder."""

from app.schemas.analysis import AnalysisResult
from app.services.fixture_registry import get_fixture_definition
from app.services.website_analyzer import build_analysis_payload
from app.services.url_security import is_safe_url


def _payload(html: str, url: str = "https://example.test") -> dict:
    payload = build_analysis_payload(
        requested_url=url,
        final_url=url,
        status_code=200,
        html=html,
        inspected_at="2026-01-01T00:00:00+00:00",
    )
    payload["schema_version"] = 1
    payload["mode"] = "fixture"
    return payload


def test_fixture_payload_validates_against_schema():
    fixture = get_fixture_definition("landing-v1")
    result = AnalysisResult.model_validate(_payload(fixture.html))
    assert result.metadata.title.value == "Northstar Studio — Synthetic Fixture"
    assert result.metadata.language.value == "en"
    assert any(
        item.label.value == "Features" for item in result.navigation.value
    )
    assert any(
        section.heading.value == "Build with clarity"
        for section in result.sections.value
    )


def test_extracts_css_colors_and_typography():
    html = """
    <html lang="de"><head><style>
      body { color: #112233; background: rgb(10, 20, 30);
             font-family: "Inter", sans-serif; font-size: 16px;
             font-weight: 700; line-height: 24px; }
    </style></head><body><h1>Hall</h1></body></html>
    """
    result = AnalysisResult.model_validate(_payload(html))
    color_values = [c.value.value for c in result.colors.value]
    assert "#112233" in color_values
    assert "rgb(10, 20, 30)" in color_values
    assert result.typography.value.font_families.value[0] == "Inter"
    assert 16.0 in result.typography.value.font_sizes_px.value
    assert 700 in result.typography.value.font_weights.value
    assert 24.0 in result.typography.value.line_heights_px.value


def test_extracts_forms_buttons_and_assets():
    html = """
    <html><body>
      <form action="/signup" method="post">
        <label for="email">Email address</label>
        <input id="email" name="email" type="email" required>
        <button type="submit">Join</button>
      </form>
      <img src="/logo.png" alt="Logo">
    </body></html>
    """
    result = AnalysisResult.model_validate(_payload(html))
    forms = result.controls.forms.value
    assert len(forms) == 1
    assert forms[0].action.value == "/signup"
    assert forms[0].method.value == "post"
    field = forms[0].fields.value[0]
    assert field.name.value == "email"
    assert field.label.value == "Email address"
    assert field.required.value is True
    assert result.controls.buttons.value[0].label.value == "Join"
    assert result.assets.value[0].src.value == "/logo.png"


def test_missing_title_and_description_raise_warnings():
    result = AnalysisResult.model_validate(_payload("<html><body><p>hi</p></body></html>"))
    codes = {warning.code for warning in result.warnings}
    assert "missing_title" in codes
    assert "missing_description" in codes


def test_is_safe_url_blocks_private_targets():
    assert is_safe_url("https://example.com") is True
    assert is_safe_url("http://127.0.0.1/") is False
    assert is_safe_url("http://192.168.1.1/") is False
    assert is_safe_url("file:///etc/passwd") is False
    assert is_safe_url("ftp://example.com") is False


def test_stylesheet_hrefs_lists_stylesheet_links_in_order():
    from app.services.website_analyzer import stylesheet_hrefs

    html = (
        "<html><head>"
        '<link rel="icon" href="/favicon.ico">'
        '<link rel="stylesheet" href="https://cdn.test/a.css">'
        '<link href="/b.css" rel="stylesheet">'
        '<link rel="preload stylesheet" href="/c.css">'
        '<link rel="stylesheet" href="/a.css">'
        "</head></html>"
    )
    assert stylesheet_hrefs(html) == [
        "https://cdn.test/a.css",
        "/b.css",
        "/c.css",
        "/a.css",
    ]


def test_external_css_contributes_colors_and_typography():
    html = (
        "<html><head><title>Ext</title></head>"
        "<body><p>hi</p></body></html>"
    )
    payload = build_analysis_payload(
        requested_url="https://example.test",
        final_url="https://example.test",
        status_code=200,
        html=html,
        inspected_at="2026-01-01T00:00:00+00:00",
        external_css='body { color: #336699; font-family: "Roboto"; }',
    )
    payload["schema_version"] = 1
    payload["mode"] = "fixture"
    result = AnalysisResult.model_validate(payload)
    color_values = [c.value.value for c in result.colors.value]
    assert "#336699" in color_values
    assert "Roboto" in result.typography.value.font_families.value


def test_external_css_error_surfaces_as_warning():
    html = "<html><head><title>W</title></head><body></body></html>"
    payload = build_analysis_payload(
        requested_url="https://example.test",
        final_url="https://example.test",
        status_code=200,
        html=html,
        inspected_at="2026-01-01T00:00:00+00:00",
        external_css_error="2 stylesheet link(s) found but none could be fetched.",
    )
    codes = [w["code"] for w in payload["warnings"]]
    assert "external_css_unavailable" in codes


def test_font_weight_keywords_do_not_crash_extraction():
    """CSS keywords bold/normal must map to numeric weights (no int() crash)."""
    payload = build_analysis_payload(
        requested_url="https://example.test",
        final_url="https://example.test",
        status_code=200,
        html=(
            "<html><head><title>K</title><style>"
            "h1 { font-weight: bold; }"
            "p { font-weight: normal; }"
            "a { font-weight:700; }"
            "</style></head><body></body></html>"
        ),
        inspected_at="2026-01-01T00:00:00+00:00",
    )
    payload["schema_version"] = 1
    payload["mode"] = "fixture"
    result = AnalysisResult.model_validate(payload)
    weights = result.typography.value.font_weights.value
    assert 700 in weights
    assert 400 in weights


def test_navigation_deduplicates_normalizes_and_classifies_links():
    html = """
    <html><head><title>Nav</title></head><body>
      <header>
        <nav>
          <a href="/pricing?utm_source=ads&amp;plan=pro">Pricing</a>
          <a href="https://example.test/pricing/?plan=pro&amp;gclid=123">Pricing Copy</a>
          <a class="btn cta" href="/signup">Start now</a>
        </nav>
      </header>
      <main>
        <p><a href="/docs?tab=api#intro">Docs</a></p>
        <p><a href="https://other.example/blog?fbclid=xyz">External Blog</a></p>
      </main>
      <footer>
        <a href="/pricing?plan=pro">Pricing Footer</a>
        <a href="/privacy">Privacy</a>
      </footer>
    </body></html>
    """
    result = AnalysisResult.model_validate(_payload(html, url="https://example.test/"))
    nav = result.navigation.value
    by_url = {item.normalized_url: item for item in nav}

    assert "https://example.test/pricing?plan=pro" in by_url
    pricing = by_url["https://example.test/pricing?plan=pro"]
    assert pricing.occurrences == 3
    assert pricing.category == "primary"

    assert by_url["https://example.test/signup"].category == "cta"
    assert by_url["https://example.test/docs?tab=api"].category == "content"
    assert by_url["https://example.test/privacy"].category == "footer"
    assert by_url["https://other.example/blog"].is_external is True

    assert result.metrics is not None
    assert result.metrics.total_links == 7
    assert result.metrics.unique_links == 5
    assert result.metrics.duplicate_links_removed == 2


def test_colors_handle_css_variables_transparent_and_gradients():
    html = """
    <html><head><title>Colors</title><style>
      :root {
        --surface-bg: #FFFFFF;
        --ink: rgb(17, 24, 39);
        --brand: #635BFF;
        --cycle-a: var(--cycle-b);
        --cycle-b: var(--cycle-a);
      }
      body { background-color: var(--surface-bg); color: var(--ink); }
      .card { border-color: #e2e8f0; background: transparent; color: rgba(0, 0, 0, 0); }
      .hero { background-image: linear-gradient(90deg, #ff5500, #00aaff); }
      .btn { background: var(--brand); }
      .tag { color: hsla(210, 100%, 50%, 0.5); }
    </style></head><body><h1>Hi</h1></body></html>
    """
    result = AnalysisResult.model_validate(_payload(html))
    colors = result.colors.value

    norms = {c.normalized_value for c in colors}
    assert "#ffffff" in norms
    assert "#111827" in norms
    assert "#635bff" in norms
    assert "#e2e8f0" in norms
    assert "rgba(0, 0, 0, 0)" in norms

    transparent_items = [c for c in colors if c.is_transparent]
    assert len(transparent_items) == 1
    assert transparent_items[0].usage_count.value == 2
    assert all(c.role == "transparent" for c in transparent_items)

    gradient_items = [c for c in colors if c.is_gradient_stop]
    grad_norms = {c.normalized_value for c in gradient_items}
    assert "#ff5500" in grad_norms
    assert "#00aaff" in grad_norms

    roles = {c.role for c in colors}
    assert "background" in roles
    assert "text" in roles
    assert "border" in roles
    assert "primary" in roles or "accent" in roles
    assert result.metrics is not None
    assert result.metrics.transparent_colors == 1
    assert result.metrics.gradient_colors >= 2
    assert result.metrics.semantic_color_tokens >= 3


def test_typography_resolves_vars_and_filters_fallback_fonts():
    html = """
    <html><head><title>Typo</title><style>
      :root { --font-display: "Plus Jakarta Sans", system-ui, sans-serif; }
      h1 { font-family: var(--font-display); font-size: 2rem; font-weight: 700;
           line-height: 1.2em; letter-spacing: -0.02em; }
      p { font-family: var(--missing-font), -apple-system, BlinkMacSystemFont, sans-serif;
          font-size: 16px; font-weight: normal; line-height: 24px; }
      button { font-size: 0.875rem; font-weight: semibold; }
    </style></head><body><h1>Heading</h1><p>Body</p></body></html>
    """
    result = AnalysisResult.model_validate(_payload(html))
    typo = result.typography.value
    assert typo.font_families.value == ["Plus Jakarta Sans"]
    assert "sans-serif" in [f.lower() for f in typo.fallback_fonts]
    assert "system-ui" in [f.lower() for f in typo.fallback_fonts]
    assert "--missing-font" in typo.unresolved_variables
    assert 32.0 in typo.font_sizes_px.value
    assert 14.0 in typo.font_sizes_px.value
    assert 600 in typo.font_weights.value
    assert "-0.02em" in typo.letter_spacings
    categories = {entry.category for entry in typo.hierarchy}
    assert {"heading", "body", "button"}.issubset(categories)
    assert any(w.code == "unresolved_font_variables" for w in result.warnings)


def test_nested_oversized_buttons_and_accessible_labels():
    html = """
    <html><head><title>Controls</title></head><body>
      <button type="button">
        <svg><title>Icon</title><path/></svg>
        Save changes
      </button>
      <button type="button">Save changes</button>
      <button type="button" aria-label="Open menu">
        <h3>Mega Menu Section</h3>
        <p>This button wraps an entire content section that is far too long to be a label.</p>
      </button>
      <button type="button">
        <section><h2>Huge accidental wrapper</h2><p>Content text</p></section>
      </button>
      <form action="/login" method="post">
        <label for="user-email">Work email</label>
        <input id="user-email" name="email" type="email" required>
        <label>Remember me <input type="checkbox" name="remember"></label>
        <select name="region" aria-label="Region"><option>US</option></select>
        <textarea name="notes" placeholder="Notes"></textarea>
        <div role="switch" aria-label="Dark mode"></div>
      </form>
    </body></html>
    """
    result = AnalysisResult.model_validate(_payload(html))
    btns = result.controls.buttons.value
    labels = [b.accessible_name for b in btns]
    assert "Save changes" in labels
    assert "Open menu" in labels
    # Icon SVG <title> must not pollute button text.
    save_btn = next(b for b in btns if b.accessible_name == "Save changes")
    assert save_btn.occurrences == 2
    assert "Icon" not in save_btn.label.value
    # Unlabelled section-wrapping button must be skipped with a warning.
    assert not any("Huge accidental wrapper" in (lbl or "") for lbl in labels)
    assert any(w.code == "oversized_button_skipped" for w in result.warnings)

    fields = result.controls.forms.value[0].fields.value
    by_name = {f.name.value: f for f in fields}
    assert by_name["email"].accessible_name == "Work email"
    assert by_name["remember"].accessible_name == "Remember me"
    assert by_name["region"].accessible_name == "Region"
    assert by_name["notes"].accessible_name == "Notes"
    assert result.controls.raw_element_count > result.controls.unique_pattern_count


def test_assets_extract_deduplicate_and_merge_verification():
    html = """
    <html><head><title>Assets</title><style>
      .hero { background-image: url('/images/hero-bg.webp'); }
    </style></head><body>
      <img src="/logo.png" alt="Logo" width="120" height="40" loading="lazy">
      <img src="https://example.test/logo.png" alt="Logo dup">
      <picture>
        <source srcset="/images/banner.avif 1x, /images/banner-2x.avif 2x" type="image/avif">
        <img src="/images/banner.png" alt="Banner">
      </picture>
      <img src="/broken.png" alt="Broken">
      <img src="http://127.0.0.1/secret.png" alt="Blocked">
    </body></html>
    """
    verification = {
        "https://example.test/logo.png": {
            "status": "verified",
            "http_status": 200,
            "content_type": "image/png",
            "error": None,
        },
        "https://example.test/broken.png": {
            "status": "broken",
            "http_status": 404,
            "content_type": None,
            "error": "HTTP 404",
        },
        "http://127.0.0.1/secret.png": {
            "status": "blocked",
            "http_status": None,
            "content_type": None,
            "error": "Blocked by SSRF policy.",
        },
    }
    payload = build_analysis_payload(
        requested_url="https://example.test",
        final_url="https://example.test",
        status_code=200,
        html=html,
        inspected_at="2026-01-01T00:00:00+00:00",
        asset_verification=verification,
    )
    payload["schema_version"] = 1
    payload["mode"] = "fixture"
    result = AnalysisResult.model_validate(payload)
    by_url = {a.normalized_url: a for a in result.assets.value}

    assert by_url["https://example.test/logo.png"].occurrences == 2
    assert by_url["https://example.test/logo.png"].verification_status == "verified"
    assert by_url["https://example.test/logo.png"].declared_width == 120
    assert by_url["https://example.test/logo.png"].loading == "lazy"
    assert by_url["https://example.test/images/hero-bg.webp"].source_type == "css_background"
    assert by_url["https://example.test/images/banner.avif"].source_type == "picture"
    assert by_url["https://example.test/broken.png"].verification_status == "broken"
    assert by_url["http://127.0.0.1/secret.png"].verification_status == "blocked"
    assert by_url["https://example.test/images/banner.png"].verification_status == "unverified"
    assert result.metrics is not None
    assert result.metrics.verified_assets == 1
    assert result.metrics.broken_assets == 1
    assert result.metrics.blocked_assets == 1
    assert any(w.code == "broken_assets_detected" for w in result.warnings)


def test_missing_playwright_reports_honest_skip(monkeypatch):
    from app.services import website_analyzer

    monkeypatch.setattr(
        website_analyzer,
        "_PLAYWRIGHT_PROBE",
        {"checked": True, "ready": False, "reason": "Chromium not installed."},
    )
    browser_result = website_analyzer.run_browser_analysis("https://example.com")
    assert browser_result["status"] == "skipped"
    assert "Chromium" in browser_result["skip_reason"]

    payload = build_analysis_payload(
        requested_url="https://example.com",
        final_url="https://example.com",
        status_code=200,
        html="<html><head><title>T</title></head><body><h1>H</h1></body></html>",
        browser_result=browser_result,
    )
    payload["schema_version"] = 1
    payload["mode"] = "restricted_live"
    result = AnalysisResult.model_validate(payload)
    assert result.responsive.provenance == "unavailable"
    assert result.metrics is not None
    assert result.metrics.analysis_mode == "static"
    assert result.metrics.browser_status == "skipped"


def test_browser_verified_responsive_overflow_merges_into_result():
    browser_result = {
        "status": "verified",
        "skip_reason": None,
        "computed_colors": [("rgb(10, 20, 30)", "background-color")],
        "computed_fonts": ["Sohne"],
        "console_errors": ["error: failed script"],
        "failed_requests": ["404 https://example.com/missing.js"],
        "responsive": [
            {
                "viewport": {"provenance": "observed", "value": {"width_px": 1440, "height_px": 900}, "method": "playwright-computed"},
                "navigation_visible": {"provenance": "observed", "value": True, "method": "playwright-computed"},
                "horizontal_overflow": {"provenance": "observed", "value": False, "method": "playwright-computed"},
                "visible_heading_count": {"provenance": "observed", "value": 3, "method": "playwright-computed"},
                "viewport_label": "desktop",
                "screenshot_url": "/api/v1/projects/p/analyses/a/screenshots/desktop",
                "document_width_px": 1440,
                "document_height_px": 2400,
                "console_error_count": 1,
                "failed_request_count": 1,
                "status": "verified",
                "skip_reason": None,
            },
            {
                "viewport": {"provenance": "observed", "value": {"width_px": 390, "height_px": 844}, "method": "playwright-computed"},
                "navigation_visible": {"provenance": "observed", "value": False, "method": "playwright-computed"},
                "horizontal_overflow": {"provenance": "observed", "value": True, "method": "playwright-computed"},
                "visible_heading_count": {"provenance": "observed", "value": 2, "method": "playwright-computed"},
                "viewport_label": "mobile",
                "screenshot_url": "/api/v1/projects/p/analyses/a/screenshots/mobile",
                "document_width_px": 450,
                "document_height_px": 3100,
                "console_error_count": 1,
                "failed_request_count": 1,
                "status": "verified",
                "skip_reason": None,
            },
        ],
        "layout": [],
    }
    payload = build_analysis_payload(
        requested_url="https://example.com",
        final_url="https://example.com",
        status_code=200,
        html="<html><head><title>B</title></head><body><h1>Hi</h1></body></html>",
        browser_result=browser_result,
    )
    payload["schema_version"] = 1
    payload["mode"] = "restricted_live"
    result = AnalysisResult.model_validate(payload)
    assert result.metrics is not None
    assert result.metrics.analysis_mode == "browser_verified"
    assert result.metrics.browser_status == "verified"
    assert "Sohne" in result.typography.value.resolved_font_families
    assert result.responsive.value[1].horizontal_overflow.value is True
    assert result.metrics.console_errors == ["error: failed script"]
    assert result.metrics.failed_requests == ["404 https://example.com/missing.js"]


def test_verify_asset_urls_blocks_ssrf_and_handles_http_statuses(monkeypatch):
    import asyncio
    import httpx
    from app.services import website_analyzer

    def fake_safe(url: str) -> bool:
        return "127.0.0.1" not in url and "internal" not in url

    monkeypatch.setattr(website_analyzer, "is_safe_url", fake_safe)

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/ok.png":
            return httpx.Response(200, headers={"content-type": "image/png"})
        if request.url.path == "/missing.png":
            return httpx.Response(404)
        if request.url.path == "/redir-private.png":
            return httpx.Response(302, headers={"location": "http://127.0.0.1/admin.png"})
        if request.url.path == "/denied.png":
            return httpx.Response(403)
        return httpx.Response(500)

    async def _run():
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(transport=transport) as client:
            return await website_analyzer.verify_asset_urls(
                client,
                [
                    "https://cdn.example/ok.png",
                    "https://cdn.example/missing.png",
                    "https://cdn.example/redir-private.png",
                    "https://cdn.example/denied.png",
                    "http://127.0.0.1/local.png",
                    "data:image/svg+xml;base64,abc",
                ],
            )

    res = asyncio.run(_run())
    assert res["https://cdn.example/ok.png"]["status"] == "verified"
    assert res["https://cdn.example/missing.png"]["status"] == "broken"
    assert res["https://cdn.example/redir-private.png"]["status"] == "blocked"
    assert res["https://cdn.example/denied.png"]["status"] == "blocked"
    assert res["http://127.0.0.1/local.png"]["status"] == "blocked"
    assert res["data:image/svg+xml;base64,abc"]["status"] == "unverified"


def test_analyze_url_rejects_unsafe_redirect(monkeypatch):
    import asyncio
    import httpx
    import pytest
    from app.services import website_analyzer

    monkeypatch.setattr(
        website_analyzer,
        "is_safe_url",
        lambda url: "169.254.169.254" not in url and "127.0.0.1" not in url,
    )

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def get(self, url, **kwargs):
            return httpx.Response(
                302,
                headers={"location": "http://169.254.169.254/latest/meta-data/"},
                request=httpx.Request("GET", url),
            )

    monkeypatch.setattr(website_analyzer.httpx, "AsyncClient", _FakeClient)

    with pytest.raises(ValueError, match="Unsafe redirect target"):
        asyncio.run(website_analyzer.WebsiteAnalyzer.analyze_url("https://example.com"))



# -- JavaScript-rendered pages (SPA shells) ---------------------------------
#
# React/Vue/Vite apps ship an empty HTML shell (`<div id="root"></div>` plus
# script tags); the real content only exists after JavaScript runs. The
# static parser therefore finds 0 sections. When the browser pass verified
# the page it captures the rendered DOM, and the payload builder adopts
# sections/navigation/controls from it where the static parse found none.

_JS_SHELL_HTML = """<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Ayush Patil | Developer Portfolio</title>
    <script type="module" crossorigin src="/assets/index-Dk4x9Q2w.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-Ab3Cd5Ef.css" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
"""

_RENDERED_PORTFOLIO_HTML = """<!doctype html>
<html lang="en">
  <head><title>Ayush Patil | Developer Portfolio</title></head>
  <body>
    <header>
      <nav>
        <a href="/">Home</a>
        <a href="#projects">Projects</a>
        <a href="#contact">Contact</a>
      </nav>
    </header>
    <main>
      <section>
        <h1>Ayush Patil</h1>
        <p>Full Stack Developer building web applications.</p>
      </section>
      <section>
        <h2>Projects</h2>
        <p>Selected work and experiments.</p>
      </section>
      <button type="button">Hire Me</button>
    </main>
  </body>
</html>
"""


def _payload_with_browser(
    html: str,
    rendered_html: str,
    url: str = "https://ayush-dev-portfolio-psi.vercel.app",
) -> dict:
    payload = build_analysis_payload(
        requested_url=url,
        final_url=url,
        status_code=200,
        html=html,
        inspected_at="2026-01-01T00:00:00+00:00",
        browser_result={
            "status": "verified",
            "skip_reason": None,
            "rendered_html": rendered_html,
            "computed_colors": [],
            "computed_fonts": [],
            "loaded_font_faces": [],
            "computed_typography": {},
            "failed_requests": [],
            "console_errors": [],
            "responsive": [],
            "layout": [],
        },
    )
    payload["schema_version"] = 1
    payload["mode"] = "restricted_live"
    return payload


def test_js_shell_without_rendered_dom_stays_honestly_empty():
    result = AnalysisResult.model_validate(_payload(_JS_SHELL_HTML))
    assert result.sections.value == []
    assert result.navigation.value == []
    assert "rendered_dom_used" not in {warning.code for warning in result.warnings}


def test_js_shell_gets_sections_from_rendered_dom():
    result = AnalysisResult.model_validate(
        _payload_with_browser(_JS_SHELL_HTML, _RENDERED_PORTFOLIO_HTML)
    )

    headings = [section.heading.value for section in result.sections.value]
    assert "Ayush Patil" in headings
    assert "Projects" in headings

    nav_labels = [item.label.value for item in result.navigation.value]
    assert "Projects" in nav_labels

    button_labels = [b.label.value for b in result.controls.buttons.value]
    assert "Hire Me" in button_labels

    assert "rendered_dom_used" in {warning.code for warning in result.warnings}
    assert result.metrics.website_owned_sections >= 2


def test_rendered_dom_does_not_override_static_sections():
    static_html = """
    <html><head><title>Static</title></head><body>
      <nav><a href="/">Home</a></nav>
      <main>
        <section><h1>Static Heading</h1><p>Server-rendered copy.</p></section>
        <button type="button">Static Action</button>
      </main>
    </body></html>
    """
    result = AnalysisResult.model_validate(
        _payload_with_browser(static_html, _RENDERED_PORTFOLIO_HTML)
    )

    headings = [section.heading.value for section in result.sections.value]
    assert headings == ["Static Heading"]
    assert "rendered_dom_used" not in {warning.code for warning in result.warnings}
