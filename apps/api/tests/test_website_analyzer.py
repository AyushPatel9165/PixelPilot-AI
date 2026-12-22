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
