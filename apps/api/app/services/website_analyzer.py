"""Safe website fetching and structured HTML analysis.

The analyzer turns a fetched HTML document into the ``AnalysisResult``
payload consumed by the design-manifest and code-generation stages. Every
value carries provenance metadata (``observed`` / ``inferred`` /
``unavailable``) so downstream stages can distinguish facts from guesses.

Security posture:

* Only ``http`` / ``https`` URLs whose host resolves to a public address
  are fetched (see :func:`app.services.url_security.is_safe_url`).
* Redirects are followed manually and every hop is re-validated, so an
  open redirect cannot reach loopback or private networks.
* Response bodies are capped and request time is bounded.
"""

from __future__ import annotations

import re
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
from typing import Any

import httpx

from app.services.url_security import is_safe_url

MAX_RESPONSE_BYTES = 2 * 1024 * 1024
MAX_REDIRECTS = 5
REQUEST_TIMEOUT_SECONDS = 15.0

# Caps applied to extracted collections; hits are recorded in the
# ``truncation`` block of the result.
_LIMITS: dict[str, int] = {
    "navigation": 100,
    "sections": 50,
    "colors": 30,
    "font_families": 20,
    "font_sizes_px": 30,
    "font_weights": 10,
    "line_heights_px": 20,
    "assets": 50,
    "forms": 20,
    "buttons": 50,
    "tags": 20,
}

_METHOD_HTML = "html.parser"
_METHOD_CSS = "css-parse"

# External stylesheet fetch caps (the agent must work on real sites that
# ship CSS in <link> files, not just inline <style> blocks).
MAX_STYLESHEETS = 4
MAX_STYLESHEET_BYTES = 256_000
STYLESHEET_TIMEOUT_SECONDS = 4.0
_STYLESHEET_TAG_RE = re.compile(r"<link\b[^>]*>", re.IGNORECASE)
_STYLESHEET_HREF_RE = re.compile(r"""href\s*=\s*["']([^"']+)["']""", re.IGNORECASE)
_STYLESHEET_REL_RE = re.compile(r"""rel\s*=\s*["']([^"']+)["']""", re.IGNORECASE)
_METHOD_HTTP = "httpx"

_COLOR_DECL_RE = re.compile(
    r"([a-zA-Z-]+)\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))", re.IGNORECASE
)
_HEX_RE = re.compile(r"#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b|#[0-9a-fA-F]{3}\b")
_FONT_FAMILY_RE = re.compile(r"font-family\s*:\s*([^;}]+)", re.IGNORECASE)
_FONT_SIZE_RE = re.compile(r"font-size\s*:\s*([\d.]+)px", re.IGNORECASE)
_FONT_WEIGHT_RE = re.compile(r"font-weight\s*:\s*(\d{3}|bold|normal)", re.IGNORECASE)
_LINE_HEIGHT_RE = re.compile(r"line-height\s*:\s*([\d.]+)px", re.IGNORECASE)

_HEADING_TAGS = {f"h{level}" for level in range(1, 7)}
_SKIP_CONTENT_TAGS = {"script", "style", "noscript", "template"}


def _observed(value: Any, method: str = _METHOD_HTML) -> dict[str, Any]:
    return {"provenance": "observed", "value": value, "method": method}


def _inferred(value: Any, confidence: float, method: str) -> dict[str, Any]:
    return {
        "provenance": "inferred",
        "value": value,
        "method": method,
        "confidence": confidence,
    }


def _cap(items: list, key: str, counts: dict[str, int], limits_hit: list[str]) -> list:
    limit = _LIMITS[key]
    if len(items) > limit:
        counts[key] = len(items) - limit
        if key not in limits_hit:
            limits_hit.append(key)
        return items[:limit]
    return items


class WebsiteParser(HTMLParser):
    """Extracts structured facts from an HTML document.

    The parser is deliberately dependency-free (stdlib ``html.parser``) and
    collects only what static markup can prove — anything that would need a
    rendering engine is reported as ``unavailable`` downstream.
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.metadata: dict[str, str] = {
            "title": "",
            "description": "",
            "language": "en",
            "canonical_url": "",
        }
        self.tags: list[dict[str, str]] = []
        self.navigation: list[dict[str, str]] = []
        self.sections: list[dict[str, Any]] = []
        self.assets: list[dict[str, str]] = []
        self.forms: list[dict[str, Any]] = []
        self.buttons: list[dict[str, Any]] = []

        self._in_title = False
        self._skip_depth = 0
        self._title_parts: list[str] = []

        self._anchor: dict[str, str] | None = None
        self._anchor_text: list[str] = []

        self._heading: dict[str, Any] | None = None
        self._heading_done = False
        self._section_text: list[str] = []

        self._label_text: dict[str, str] = {}
        self._in_label = False
        self._label_for: str | None = None
        self._label_parts: list[str] = []

        self._in_button = False
        self._button_text: list[str] = []
        self._button_attrs: dict[str, str] = {}

        self._form_attrs: dict[str, str] | None = None
        self._form_fields: list[dict[str, Any]] = []
        self._current_field: dict[str, Any] | None = None
        self._field_text: list[str] = []

        self.css_text: list[str] = []

    # -- helpers ---------------------------------------------------------
    def _flush_section(self) -> None:
        if self._heading is None:
            return
        if not self._heading_done:
            self._heading["heading"] = " ".join(
                getattr(self, "_heading_text_parts", [])
            ).strip()
        text = " ".join(part for part in self._section_text if part).strip()
        self._heading["text"] = text
        self.sections.append(self._heading)
        self._heading = None
        self._section_text = []

    def _flush_field(
        self, field: dict[str, Any], fallback_text: str = ""
    ) -> None:
        label = self._label_text.get(field["name"], field["label"])
        if not label:
            label = fallback_text
        field["label"] = label
        self._form_fields.append(field)

    def finalize(self) -> None:
        """Close any section still open at the end of the document."""
        self._flush_section()

    # -- html.parser hooks ----------------------------------------------
    def handle_starttag(self, tag: str, attrs: list) -> None:
        attrs_dict = {key: (value or "") for key, value in attrs}

        if tag in _SKIP_CONTENT_TAGS:
            self._skip_depth += 1
            if tag == "style":
                # CSS is collected via handle_data while skipped for text.
                pass
            return
        if self._skip_depth > 0 and tag != "style":
            return

        if tag == "html" and attrs_dict.get("lang"):
            self.metadata["language"] = attrs_dict["lang"]
        elif tag == "title":
            self._in_title = True
            self._title_parts = []
        elif tag == "meta":
            name = (attrs_dict.get("name") or attrs_dict.get("property") or "").lower()
            content = attrs_dict.get("content", "")
            if name == "description" and content:
                self.metadata["description"] = content
            if name and content and (name.startswith("og:") or name.startswith("twitter:")):
                self.tags.append({"name": name, "content": content})
        elif tag == "link" and attrs_dict.get("rel", "").lower() == "canonical":
            self.metadata["canonical_url"] = attrs_dict.get("href", "")
        elif tag == "style":
            pass  # text captured by handle_data
        elif tag == "a" and attrs_dict.get("href") is not None:
            self._anchor = {"href": attrs_dict["href"], "role": "link"}
            self._anchor_text = []
        elif tag in _HEADING_TAGS:
            self._flush_section()
            level = int(tag[1])
            self._heading = {"heading": "", "heading_level": level, "text": ""}
            self._heading_done = False
            self._section_text = []
            self._heading_text_parts: list[str] = []
        elif tag == "img":
            self.assets.append(
                {"src": attrs_dict.get("src", ""), "alt": attrs_dict.get("alt", "")}
            )
        elif tag == "form":
            self._form_attrs = {
                "method": attrs_dict.get("method", "get").lower(),
                "action": attrs_dict.get("action", ""),
            }
            self._form_fields = []
        elif tag == "input":
            # <input> is a void element: it never receives an end tag, so
            # the field is registered immediately.
            self._flush_field(
                {
                    "type": attrs_dict.get("type", "text"),
                    "name": attrs_dict.get("name", ""),
                    "label": attrs_dict.get("placeholder", ""),
                    "required": "required" in attrs_dict,
                },
                fallback_text="",
            )
        elif tag in ("select", "textarea"):
            self._current_field = {
                "type": tag,
                "name": attrs_dict.get("name", ""),
                "label": attrs_dict.get("placeholder", ""),
                "required": "required" in attrs_dict,
            }
            self._field_text = []
        elif tag == "label":
            self._in_label = True
            self._label_for = attrs_dict.get("for") or None
            self._label_parts = []
        elif tag == "button":
            self._in_button = True
            self._button_text = []
            self._button_attrs = attrs_dict
        elif tag == "p" and self._heading is not None:
            self._section_text.append("")  # marker for paragraph start

    def handle_endtag(self, tag: str) -> None:
        if tag in _SKIP_CONTENT_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if self._skip_depth > 0:
            return

        if tag == "title":
            self._in_title = False
            title = " ".join(self._title_parts).strip()
            if title:
                self.metadata["title"] = title
        elif tag == "a" and self._anchor is not None:
            label = " ".join(self._anchor_text).strip()
            self.navigation.append(
                {
                    "label": label or self._anchor["href"],
                    "href": self._anchor["href"],
                    "role": self._anchor["role"],
                }
            )
            self._anchor = None
            self._anchor_text = []
        elif tag in _HEADING_TAGS and self._heading is not None:
            heading = " ".join(getattr(self, "_heading_text_parts", [])).strip()
            self._heading["heading"] = heading
            self._heading_done = True
        elif tag == "form" and self._form_attrs is not None:
            self.forms.append(
                {
                    "method": self._form_attrs["method"],
                    "action": self._form_attrs["action"],
                    "fields": self._form_fields,
                }
            )
            self._form_attrs = None
            self._form_fields = []
        elif tag in ("select", "textarea") and self._current_field is not None:
            self._flush_field(
                self._current_field,
                fallback_text=" ".join(self._field_text).strip(),
            )
            self._current_field = None
            self._field_text = []
        elif tag == "label" and self._in_label:
            text = " ".join(self._label_parts).strip()
            if text and self._label_for:
                self._label_text[self._label_for] = text
            self._in_label = False
            self._label_for = None
            self._label_parts = []
        elif tag == "button" and self._in_button:
            label = " ".join(self._button_text).strip()
            self.buttons.append(
                {
                    "label": label,
                    "type": self._button_attrs.get("type", "submit"),
                    "disabled": "disabled" in self._button_attrs,
                    "visible": "hidden" not in self._button_attrs,
                }
            )
            self._in_button = False
            self._button_text = []
            self._button_attrs = {}

    def handle_data(self, data: str) -> None:
        text = data.strip()
        if not text:
            return

        # CSS inside <style> blocks feeds typography/colour extraction even
        # though style content is skipped for visible-text purposes.
        if self._skip_depth > 0:
            # handle_starttag increments skip depth for style/script; data
            # inside them is captured only for CSS parsing.
            return

        if self._in_title:
            self._title_parts.append(text)
        if self._anchor is not None:
            self._anchor_text.append(text)
        if self._heading is not None:
            if not self._heading_done:
                self._heading_text_parts.append(text)
            elif self._section_text:
                self._section_text[-1] = (self._section_text[-1] + " " + text).strip()
            else:
                self._section_text.append(text)
        if self._in_label:
            self._label_parts.append(text)
        if self._current_field is not None:
            self._field_text.append(text)
        if self._in_button:
            self._button_text.append(text)

    def handle_startendtag(self, tag: str, attrs: list) -> None:
        # Self-closing tags (e.g. <img/>, <input/>) never get an end tag.
        self.handle_starttag(tag, attrs)
        if tag not in ("img", "input", "meta", "link", "br", "hr", "source"):
            self.handle_endtag(tag)


def _extract_css_blocks(html: str) -> str:
    return " ".join(re.findall(r"<style[^>]*>(.*?)</style>", html, re.IGNORECASE | re.DOTALL))


def _extract_inline_styles(html: str) -> str:
    return " ".join(re.findall(r'style="([^"]*)"', html, re.IGNORECASE))


def _extract_colors(css: str) -> list[dict[str, Any]]:
    counts: Counter[tuple[str, str]] = Counter()
    for prop, value in _COLOR_DECL_RE.findall(css):
        counts[(value.lower(), prop.lower())] += 1
    captured = {value for value, _ in counts}
    for value in _HEX_RE.findall(css):
        lowered = value.lower()
        if lowered not in captured:
            counts[(lowered, "unknown")] += 1
    return [
        {
            "value": _observed(value, _METHOD_CSS),
            "css_property": _observed(prop, _METHOD_CSS),
            "usage_count": _observed(total, _METHOD_CSS),
        }
        for (value, prop), total in counts.most_common()
    ]


def _extract_typography(css: str) -> dict[str, Any]:
    families: list[str] = []
    for raw in _FONT_FAMILY_RE.findall(css):
        for family in raw.split(","):
            cleaned = family.strip().strip("'\"")
            if cleaned and cleaned.lower() not in {f.lower() for f in families}:
                families.append(cleaned)
    sizes = sorted({float(size) for size in _FONT_SIZE_RE.findall(css)})
    weights: list[int] = []
    for raw in _FONT_WEIGHT_RE.findall(css):
        # NOTE: never put int(raw) inside .get()'s default — it is
        # evaluated eagerly and crashes on the keywords bold/normal.
        lowered = raw.lower()
        if lowered in ("bold", "normal"):
            weight = 700 if lowered == "bold" else 400
        else:
            weight = int(raw)
        if weight not in weights:
            weights.append(weight)
    line_heights = sorted({float(value) for value in _LINE_HEIGHT_RE.findall(css)})

    return {
        "font_families": _observed(families, _METHOD_CSS),
        "font_sizes_px": _observed(sizes, _METHOD_CSS),
        "font_weights": _observed(sorted(weights), _METHOD_CSS),
        "line_heights_px": _observed(line_heights, _METHOD_CSS),
    }


def build_analysis_payload(
    requested_url: str,
    final_url: str,
    status_code: int,
    html: str,
    inspected_at: str | None = None,
    source_method: str = _METHOD_HTTP,
    external_css: str = "",
    external_css_error: str | None = None,
) -> dict[str, Any]:
    """Parse an HTML document into an ``AnalysisResult``-shaped payload."""
    parser = WebsiteParser()
    parser.feed(html)
    parser.close()
    parser.finalize()

    inspected = inspected_at or datetime.now(timezone.utc).isoformat()
    css = _extract_css_blocks(html) + " " + _extract_inline_styles(html)
    if external_css:
        css = css + " " + external_css
    colors = _extract_colors(css)
    typography = _extract_typography(css)

    counts: dict[str, int] = {}
    limits_hit: list[str] = []

    navigation = _cap(parser.navigation, "navigation", counts, limits_hit)
    sections = _cap(parser.sections, "sections", counts, limits_hit)
    colors = _cap(colors, "colors", counts, limits_hit)
    assets = _cap(parser.assets, "assets", counts, limits_hit)
    forms = _cap(parser.forms, "forms", counts, limits_hit)
    buttons = _cap(parser.buttons, "buttons", counts, limits_hit)
    tags = _cap(parser.tags, "tags", counts, limits_hit)
    typography["font_families"] = _observed(
        _cap(list(typography["font_families"]["value"]), "font_families", counts, limits_hit),
        _METHOD_CSS,
    )
    typography["font_sizes_px"] = _observed(
        _cap(list(typography["font_sizes_px"]["value"]), "font_sizes_px", counts, limits_hit),
        _METHOD_CSS,
    )
    typography["font_weights"] = _observed(
        _cap(list(typography["font_weights"]["value"]), "font_weights", counts, limits_hit),
        _METHOD_CSS,
    )
    typography["line_heights_px"] = _observed(
        _cap(
            list(typography["line_heights_px"]["value"]),
            "line_heights_px",
            counts,
            limits_hit,
        ),
        _METHOD_CSS,
    )

    warnings: list[dict[str, Any]] = []
    if external_css_error:
        warnings.append(
            {
                "code": "external_css_unavailable",
                "message": external_css_error,
                "provenance": "observed",
            }
        )
    if not parser.metadata["title"]:
        warnings.append(
            {
                "code": "missing_title",
                "message": "The page does not declare a <title>.",
                "provenance": "observed",
            }
        )
    if not parser.metadata["description"]:
        warnings.append(
            {
                "code": "missing_description",
                "message": "The page has no meta description.",
                "provenance": "observed",
            }
        )

    return {
        "source": {
            "requested_url": _observed(requested_url, source_method),
            "final_url": _observed(final_url, source_method),
            "status_code": _observed(status_code, source_method),
            "inspected_at": _observed(inspected, source_method),
        },
        "metadata": {
            "title": _observed(parser.metadata["title"]),
            "description": _observed(parser.metadata["description"]),
            "language": _observed(parser.metadata["language"]),
            "canonical_url": _observed(parser.metadata["canonical_url"]),
            "tags": _observed(
                [
                    {"name": _observed(tag["name"]), "content": _observed(tag["content"])}
                    for tag in tags
                ]
            ),
        },
        "navigation": _observed(
            [
                {
                    "label": _observed(item["label"]),
                    "href": _observed(item["href"]),
                    "role": _observed(item["role"]),
                }
                for item in navigation
            ]
        ),
        "sections": _observed(
            [
                {
                    "heading": _observed(item["heading"]),
                    "heading_level": _observed(item["heading_level"]),
                    "text": _observed(item["text"]),
                }
                for item in sections
            ]
        ),
        "typography": _observed(typography, _METHOD_CSS),
        "colors": _observed(colors, _METHOD_CSS),
        "layout": _observed([], _METHOD_HTML),
        "assets": _observed(
            [
                {
                    "src": _observed(item["src"]),
                    "alt": _observed(item["alt"]),
                    # Static markup cannot prove rendered sizes; they are
                    # explicitly marked as low-confidence inferences.
                    "rendered_width_px": _inferred(
                        0.0, 0.1, "static-html-no-layout"
                    ),
                    "rendered_height_px": _inferred(
                        0.0, 0.1, "static-html-no-layout"
                    ),
                }
                for item in assets
            ]
        ),
        "controls": {
            "forms": _observed(
                [
                    {
                        "method": _observed(form["method"]),
                        "action": _observed(form["action"]),
                        "fields": _observed(
                            [
                                {
                                    "type": _observed(field["type"]),
                                    "name": _observed(field["name"]),
                                    "label": _observed(field["label"]),
                                    "required": _observed(field["required"]),
                                }
                                for field in form["fields"]
                            ]
                        ),
                    }
                    for form in forms
                ]
            ),
            "buttons": _observed(
                [
                    {
                        "label": _observed(button["label"]),
                        "type": _observed(button["type"]),
                        "disabled": _observed(button["disabled"]),
                        "visible": _observed(button["visible"]),
                    }
                    for button in buttons
                ]
            ),
        },
        "responsive": _observed([], _METHOD_HTML),
        "warnings": warnings,
        "truncation": {
            "truncated": bool(limits_hit),
            "limits_hit": limits_hit,
            "counts": counts,
        },
    }


def stylesheet_hrefs(html: str) -> list[str]:
    """Collect hrefs of <link rel="stylesheet"> tags, in document order."""
    hrefs: list[str] = []
    for tag in _STYLESHEET_TAG_RE.findall(html):
        rel = _STYLESHEET_REL_RE.search(tag)
        if not rel or "stylesheet" not in rel.group(1).lower().split():
            continue
        href = _STYLESHEET_HREF_RE.search(tag)
        if href:
            hrefs.append(href.group(1).strip())
    return hrefs


async def _fetch_external_css(
    client: httpx.AsyncClient, html: str, base_url: str
) -> tuple[str, int, int]:
    """Fetch linked stylesheets safely (SSRF-checked, capped, best-effort).

    Returns ``(css_text, links_found, sheets_fetched)``. Individual
    failures are swallowed — the analysis stays honest via the counts.
    """
    targets: list[str] = []
    seen: set[str] = set()
    found = 0
    for href in stylesheet_hrefs(html):
        if not href or href.startswith(("data:", "javascript:", "#")):
            continue
        try:
            resolved = str(httpx.URL(base_url).join(href))
        except Exception:  # noqa: BLE001 - unresolvable href
            continue
        if resolved in seen:
            continue
        seen.add(resolved)
        found += 1
        if len(targets) >= MAX_STYLESHEETS:
            continue
        if not resolved.startswith(("http://", "https://")):
            continue
        if not is_safe_url(resolved):
            continue
        targets.append(resolved)

    parts: list[str] = []
    fetched = 0
    for target in targets:
        try:
            response = await client.get(
                target, timeout=STYLESHEET_TIMEOUT_SECONDS
            )
        except Exception:  # noqa: BLE001 - network failure → skip sheet
            continue
        if response.status_code != 200:
            continue
        parts.append(
            response.content[:MAX_STYLESHEET_BYTES].decode(
                "utf-8", errors="replace"
            )
        )
        fetched += 1
    return " \n ".join(parts), found, fetched


class WebsiteAnalyzer:
    """Fetches a URL safely and returns a validated analysis payload."""

    @staticmethod
    async def analyze_url(url: str) -> dict[str, Any]:
        if not is_safe_url(url):
            raise ValueError("Unsafe URL: the address is not permitted for analysis.")

        async with httpx.AsyncClient(
            follow_redirects=False,
            timeout=REQUEST_TIMEOUT_SECONDS,
            headers={"User-Agent": "PixelPilot-Analyser/1.0"},
        ) as client:
            current = url
            response: httpx.Response | None = None
            for _ in range(MAX_REDIRECTS + 1):
                response = await client.get(current)
                if response.status_code not in (301, 302, 303, 307, 308):
                    break
                location = response.headers.get("location")
                if not location:
                    break
                current = str(httpx.URL(current).join(location))
                if not is_safe_url(current):
                    raise ValueError(
                        "Unsafe redirect target: the address is not permitted "
                        "for analysis."
                    )
            if response is None:  # pragma: no cover - loop always assigns
                raise ValueError("The request could not be executed.")

            response.raise_for_status()
            body = response.content[:MAX_RESPONSE_BYTES].decode(
                "utf-8", errors="replace"
            )
            external_css, links_found, sheets_fetched = (
                await _fetch_external_css(client, body, str(response.url))
            )
            css_error = (
                f"{links_found} stylesheet link(s) found but none could "
                "be fetched."
                if links_found and not sheets_fetched
                else None
            )
            return build_analysis_payload(
                requested_url=url,
                final_url=str(response.url),
                status_code=response.status_code,
                html=body,
                external_css=external_css,
                external_css_error=css_error,
            )
