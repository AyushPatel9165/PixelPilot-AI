"""Safe website fetching, accurate static parsing, asset verification, and
optional Playwright-based responsive analysis.

Every extracted value carries explicit provenance metadata (``observed`` /
``inferred`` / ``unavailable``) so downstream stages distinguish proven facts
from heuristics.

Security posture:

* Only ``http`` / ``https`` URLs whose host resolves to a public address
  are fetched (see :func:`app.services.url_security.is_safe_url`).
* Redirects are followed manually and every hop is re-validated, so an
  open redirect cannot reach loopback or private networks.
* Response bodies are capped and request time is bounded.
* Asset verification uses bounded concurrency, short timeouts, and SSRF checks
  on every request and redirect hop.
* Optional browser rendering uses headless Chromium with request interception
  that aborts requests to private, loopback, or non-HTTP(S) URLs.
"""

from __future__ import annotations

import asyncio
import colorsys
import logging
import re
from collections import Counter
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit

import httpx

from app.services.source_classifier import classify_source
from app.services.url_security import is_safe_url

logger = logging.getLogger(__name__)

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
    "components": 80,
}

_METHOD_HTML = "html.parser"
_METHOD_CSS = "css-parse"
_METHOD_HTTP = "httpx"
_METHOD_PLAYWRIGHT = "playwright-computed"

# External stylesheet fetch caps.
MAX_STYLESHEETS = 6
MAX_STYLESHEET_BYTES = 256_000
STYLESHEET_TIMEOUT_SECONDS = 4.0

# Bounded asset verification caps.
MAX_VERIFIED_ASSETS = 20
ASSET_VERIFY_CONCURRENCY = 5
ASSET_VERIFY_TIMEOUT_SECONDS = 4.0
ASSET_MAX_REDIRECTS = 3

# Browser rendering caps.
BROWSER_TIMEOUT_MS = 15_000
MAX_BROWSER_ERRORS = 20
BROWSER_VIEWPORTS: tuple[tuple[str, int, int], ...] = (
    ("desktop", 1440, 900),
    ("tablet", 768, 1024),
    ("mobile", 390, 844),
)
ANALYSIS_SCREENSHOT_DIR = (
    Path(__file__).resolve().parents[2] / "data" / "analysis_screenshots"
)

_STYLESHEET_TAG_RE = re.compile(r"<link\b[^>]*>", re.IGNORECASE)
_STYLESHEET_HREF_RE = re.compile(r"""href\s*=\s*["']([^"']+)["']""", re.IGNORECASE)
_STYLESHEET_REL_RE = re.compile(r"""rel\s*=\s*["']([^"']+)["']""", re.IGNORECASE)

_CSS_COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)
_CSS_RULE_RE = re.compile(r"([^{}]+)\{([^{}]*)\}")
_CSS_VAR_DEF_RE = re.compile(r"(--[a-zA-Z0-9_-]+)\s*:\s*([^;}{]+)")
_VAR_CALL_RE = re.compile(
    r"var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\s*\)", re.IGNORECASE
)
_COLOR_TOKEN_RE = re.compile(
    r"#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{4}\b|#[0-9a-fA-F]{3}\b"
    r"|rgba?\([^)]*\)|hsla?\([^)]*\)|\btransparent\b",
    re.IGNORECASE,
)
_GRADIENT_RE = re.compile(
    r"(?:repeating-)?(?:linear|radial|conic)-gradient\((?:[^()]+|\([^()]*\))*\)",
    re.IGNORECASE,
)
_BG_URL_RE = re.compile(
    r"background(?:-image)?\s*:\s*[^;]*url\(\s*['\"]?([^'\")]+)['\"]?\s*\)",
    re.IGNORECASE,
)
_CSS_DECL_RE = re.compile(r"([a-zA-Z-]+)\s*:\s*([^;]+)")

_FONT_FAMILY_RE = re.compile(r"font-family\s*:\s*([^;}]+)", re.IGNORECASE)
_FONT_SIZE_RE = re.compile(r"font-size\s*:\s*([\d.]+)\s*(px|rem|em)", re.IGNORECASE)
_FONT_WEIGHT_RE = re.compile(
    r"font-weight\s*:\s*(\d{3}|bold|normal|semibold|medium|light)", re.IGNORECASE
)
_LINE_HEIGHT_RE = re.compile(
    r"line-height\s*:\s*([\d.]+)\s*(px|rem|em|%)?", re.IGNORECASE
)
_LETTER_SPACING_RE = re.compile(
    r"letter-spacing\s*:\s*([-+]?[\d.]+(?:px|rem|em)|normal)", re.IGNORECASE
)

_HEADING_TAGS = {f"h{level}" for level in range(1, 7)}
_SKIP_CONTENT_TAGS = {"script", "style", "noscript", "template"}
_SVG_ONLY_TAGS = {"svg", "path", "g", "circle", "rect", "polygon"}
_BLOCK_CONTAINER_TAGS = {"section", "article", "main", "header", "footer", "aside", "h1", "h2", "h3", "h4", "h5", "h6"}
_VOID_TAGS = {"img", "input", "meta", "link", "br", "hr", "source", "area", "base", "col", "embed", "param", "track", "wbr"}

_GENERIC_FONTS = frozenset(
    {
        "sans-serif",
        "serif",
        "monospace",
        "cursive",
        "fantasy",
        "system-ui",
        "ui-sans-serif",
        "ui-serif",
        "ui-monospace",
        "ui-rounded",
        "emoji",
        "math",
        "fangsong",
        "-apple-system",
        "blinkmacsystemfont",
        "segoe ui",
        "inherit",
        "initial",
        "unset",
        "revert",
        "revert-layer",
    }
)

_TRACKING_PARAMS = frozenset(
    {
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_term",
        "utm_content",
        "utm_id",
        "gclid",
        "fbclid",
        "msclkid",
        "mc_cid",
        "mc_eid",
        "_ga",
        "_gl",
        "ref_src",
        "igsh",
    }
)

_NAV_CATEGORY_PRIORITY = {"cta": 4, "primary": 3, "footer": 2, "content": 1}
_MAX_CONTROL_LABEL_LEN = 120
_CTA_CLASS_TOKENS = frozenset(
    {"btn", "button", "cta", "action", "primary-btn", "btn-primary", "signup", "get-started"}
)

_COLOR_PROP_NAMES = frozenset(
    {
        "color",
        "background",
        "background-color",
        "background-image",
        "border",
        "border-color",
        "border-top-color",
        "border-right-color",
        "border-bottom-color",
        "border-left-color",
        "outline",
        "outline-color",
        "fill",
        "stroke",
        "box-shadow",
        "text-decoration-color",
        "caret-color",
        "accent-color",
    }
)

_FONT_WEIGHT_KEYWORDS = {
    "light": 300,
    "normal": 400,
    "medium": 500,
    "semibold": 600,
    "bold": 700,
}

_PLAYWRIGHT_PROBE: dict[str, Any] = {"checked": False, "ready": False, "reason": None}


def _observed(value: Any, method: str = _METHOD_HTML) -> dict[str, Any]:
    return {"provenance": "observed", "value": value, "method": method}


def _inferred(value: Any, confidence: float, method: str) -> dict[str, Any]:
    return {
        "provenance": "inferred",
        "value": value,
        "method": method,
        "confidence": max(0.0, min(1.0, round(confidence, 3))),
    }


def _cap(items: list, key: str, counts: dict[str, int], limits_hit: list[str]) -> list:
    limit = _LIMITS[key]
    if len(items) > limit:
        counts[key] = len(items) - limit
        if key not in limits_hit:
            limits_hit.append(key)
        return items[:limit]
    return items


def _clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def _parse_int_attr(value: str | None) -> int | None:
    if not value:
        return None
    match = re.match(r"^\s*(\d+)", value)
    if not match:
        return None
    parsed = int(match.group(1))
    return parsed if parsed >= 0 else None


def _parse_srcset(srcset: str) -> list[str]:
    urls: list[str] = []
    for candidate in srcset.split(","):
        part = candidate.strip().split()
        if part and part[0]:
            urls.append(part[0].strip())
    return urls


def _build_selector(tag: str, attrs: dict[str, str]) -> str:
    selector = tag
    elem_id = (attrs.get("id") or "").strip()
    if elem_id and re.match(r"^[a-zA-Z0-9_-]+$", elem_id):
        selector += f"#{elem_id}"
    elem_type = (attrs.get("type") or "").strip()
    elem_name = (attrs.get("name") or "").strip()
    if elem_type:
        selector += f'[type="{elem_type}"]'
    if elem_name:
        selector += f'[name="{elem_name}"]'
    return selector[:120]


def _is_cta_like(attrs: dict[str, str]) -> bool:
    role = (attrs.get("role") or "").strip().lower()
    if role == "button":
        return True
    classes = re.split(r"[\s_-]+", (attrs.get("class") or "").lower())
    raw_classes = (attrs.get("class") or "").lower().split()
    return any(tok in _CTA_CLASS_TOKENS for tok in raw_classes) or any(
        tok in ("cta", "btn") for tok in classes
    )


_SYNTAX_MARKERS = (
    "ansi",
    "prettylights",
    "syntax",
    "hljs",
    "prism",
    "shiki",
    "codemirror",
)
_SHADOW_MARKERS = ("shadow",)
_GITHUB_GLOBAL_NAV_LABELS = frozenset(
    {
        "skip to content",
        "homepage",
        "navigation menu",
        "products",
        "solutions",
        "open source",
        "pricing",
        "search",
        "enterprise",
        "resources",
    }
)
_GITHUB_ACCOUNT_CONTROL_LABELS = frozenset(
    {
        "sign in",
        "sign up",
        "appearance settings",
        "dismiss alert",
        "dismiss error",
        "block or report",
        "block user",
        "report abuse",
    }
)
_GITHUB_PROFILE_ACTION_LABELS = frozenset(
    {
        "follow",
        "unfollow",
        "sponsor",
        "edit profile",
        "star",
        "starred",
    }
)
_STATE_CLASS_PREFIXES = ("js-", "is-", "has-", "active", "open", "selected", "hover", "focus")


def _class_signature(attrs: dict[str, str]) -> str:
    raw = (attrs.get("class") or "").strip().lower().split()
    kept = [
        c
        for c in raw
        if c and not any(c == p or c.startswith(p) for p in _STATE_CLASS_PREFIXES)
    ]
    return ".".join(sorted(kept[:2]))


def _compact_attrs(attrs: dict[str, str]) -> dict[str, str]:
    keep = ("id", "type", "name", "role", "aria-label", "title", "placeholder", "href")
    result: dict[str, str] = {}
    for key in keep:
        value = (attrs.get(key) or "").strip()
        if value:
            result[key] = value[:160]
    return result


# ---------------------------------------------------------------------------
# URL normalization
# ---------------------------------------------------------------------------


def normalize_url(raw_href: str, base_url: str) -> tuple[str, bool]:
    """Normalize an absolute or relative URL for deterministic deduplication.

    Returns ``(normalized_url, is_external)``. Preserves meaningful query
    parameters, strips only known tracking parameters, normalizes scheme/host
    and default ports, and keeps same-page fragment-only anchors intact.
    """
    cleaned = (raw_href or "").strip()
    if not cleaned:
        return "", False
    lowered = cleaned.lower()
    if lowered.startswith(("javascript:", "data:", "vbscript:", "mailto:", "tel:")):
        return cleaned, False

    if cleaned.startswith("#"):
        return cleaned, False

    try:
        base_parts = urlsplit(base_url)
        resolved = urljoin(base_url, cleaned)
        parts = urlsplit(resolved)
    except ValueError:
        return cleaned, False

    scheme = parts.scheme.lower()
    if scheme not in ("http", "https"):
        return cleaned, False

    hostname = (parts.hostname or "").lower()
    port = parts.port
    if (scheme == "http" and port == 80) or (scheme == "https" and port == 443):
        port = None
    netloc = f"{hostname}:{port}" if port else hostname

    path = parts.path or "/"
    if path != "/" and path.endswith("/"):
        path = path.rstrip("/")

    # Remove only known tracking query parameters; preserve meaningful params.
    filtered_params = [
        (k, v)
        for k, v in parse_qsl(parts.query, keep_blank_values=True)
        if k.lower() not in _TRACKING_PARAMS
    ]
    filtered_params.sort(key=lambda item: (item[0].lower(), item[1]))
    query = urlencode(filtered_params, doseq=True)

    # Keep fragment only if pointing to an in-page section on the base URL.
    fragment = ""
    if (
        parts.fragment
        and hostname == (base_parts.hostname or "").lower()
        and path == ((base_parts.path or "/").rstrip("/") or "/")
        and not query
    ):
        fragment = parts.fragment

    normalized = urlunsplit((scheme, netloc, path, query, fragment))
    base_host = (base_parts.hostname or "").lower()
    is_external = bool(base_host and base_parts.scheme in ("http", "https") and hostname != base_host)
    return normalized, is_external


# ---------------------------------------------------------------------------
# Color parsing, normalization & semantic classification
# ---------------------------------------------------------------------------


def _clamp_byte(value: float) -> int:
    return max(0, min(255, int(round(value))))


def _normalize_color(raw: str) -> tuple[str, str, tuple[int, int, int] | None, float]:
    """Normalize CSS colors to canonical ``#rrggbb`` or ``rgba(r, g, b, a)``.

    Returns ``(normalized_value, format_name, rgb_tuple, alpha)``.
    """
    value = raw.strip().lower()
    if value == "transparent":
        return "rgba(0, 0, 0, 0)", "keyword", (0, 0, 0), 0.0

    if value.startswith("#"):
        hex_body = value[1:]
        if len(hex_body) == 3:
            r, g, b = (int(ch * 2, 16) for ch in hex_body)
            return f"#{r:02x}{g:02x}{b:02x}", "hex", (r, g, b), 1.0
        if len(hex_body) == 4:
            r, g, b, a_hex = (int(ch * 2, 16) for ch in hex_body)
            alpha = round(a_hex / 255.0, 3)
            if alpha == 0:
                return "rgba(0, 0, 0, 0)", "hex", (r, g, b), 0.0
            if alpha == 1:
                return f"#{r:02x}{g:02x}{b:02x}", "hex", (r, g, b), 1.0
            return f"rgba({r}, {g}, {b}, {alpha:g})", "hex", (r, g, b), alpha
        if len(hex_body) == 6:
            r = int(hex_body[0:2], 16)
            g = int(hex_body[2:4], 16)
            b = int(hex_body[4:6], 16)
            return f"#{r:02x}{g:02x}{b:02x}", "hex", (r, g, b), 1.0
        if len(hex_body) == 8:
            r = int(hex_body[0:2], 16)
            g = int(hex_body[2:4], 16)
            b = int(hex_body[4:6], 16)
            alpha = round(int(hex_body[6:8], 16) / 255.0, 3)
            if alpha == 0:
                return "rgba(0, 0, 0, 0)", "hex", (r, g, b), 0.0
            if alpha == 1:
                return f"#{r:02x}{g:02x}{b:02x}", "hex", (r, g, b), 1.0
            return f"rgba({r}, {g}, {b}, {alpha:g})", "hex", (r, g, b), alpha

    match = re.match(r"rgba?\(\s*([^)]+)\s*\)", value)
    if match:
        parts = [p for p in re.split(r"[\s,/]+", match.group(1).strip()) if p]
        if len(parts) >= 3:
            try:
                rgb_vals: list[int] = []
                for channel in parts[:3]:
                    if channel.endswith("%"):
                        rgb_vals.append(_clamp_byte(float(channel[:-1]) * 2.55))
                    else:
                        rgb_vals.append(_clamp_byte(float(channel)))
                alpha = 1.0
                if len(parts) >= 4:
                    a_raw = parts[3]
                    alpha = float(a_raw[:-1]) / 100.0 if a_raw.endswith("%") else float(a_raw)
                    alpha = max(0.0, min(1.0, round(alpha, 3)))
                r, g, b = rgb_vals
                fmt = "rgba" if value.startswith("rgba") or alpha < 1.0 else "rgb"
                if alpha == 0:
                    return "rgba(0, 0, 0, 0)", fmt, (r, g, b), 0.0
                if alpha < 1.0:
                    return f"rgba({r}, {g}, {b}, {alpha:g})", fmt, (r, g, b), alpha
                return f"#{r:02x}{g:02x}{b:02x}", fmt, (r, g, b), 1.0
            except ValueError:
                pass

    hsl_match = re.match(r"hsla?\(\s*([^)]+)\s*\)", value)
    if hsl_match:
        parts = [p for p in re.split(r"[\s,/]+", hsl_match.group(1).strip()) if p]
        if len(parts) >= 3:
            try:
                hue_raw = parts[0]
                if hue_raw.endswith("deg"):
                    hue = float(hue_raw[:-3]) % 360.0
                elif hue_raw.endswith("turn"):
                    hue = (float(hue_raw[:-4]) * 360.0) % 360.0
                else:
                    hue = float(hue_raw) % 360.0
                sat = max(0.0, min(1.0, float(parts[1].rstrip("%")) / 100.0))
                light = max(0.0, min(1.0, float(parts[2].rstrip("%")) / 100.0))
                alpha = 1.0
                if len(parts) >= 4:
                    a_raw = parts[3]
                    alpha = float(a_raw[:-1]) / 100.0 if a_raw.endswith("%") else float(a_raw)
                    alpha = max(0.0, min(1.0, round(alpha, 3)))
                rf, gf, bf = colorsys.hls_to_rgb(hue / 360.0, light, sat)
                r, g, b = _clamp_byte(rf * 255), _clamp_byte(gf * 255), _clamp_byte(bf * 255)
                fmt = "hsla" if value.startswith("hsla") or alpha < 1.0 else "hsl"
                if alpha == 0:
                    return "rgba(0, 0, 0, 0)", fmt, (r, g, b), 0.0
                if alpha < 1.0:
                    return f"rgba({r}, {g}, {b}, {alpha:g})", fmt, (r, g, b), alpha
                return f"#{r:02x}{g:02x}{b:02x}", fmt, (r, g, b), 1.0
            except ValueError:
                pass

    return value, "unknown", None, 1.0


def _color_luminance(rgb: tuple[int, int, int]) -> float:
    return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255.0


def _color_saturation(rgb: tuple[int, int, int]) -> float:
    _, _, s = colorsys.rgb_to_hsv(rgb[0] / 255.0, rgb[1] / 255.0, rgb[2] / 255.0)
    return s


def _collect_css_vars(css: str) -> dict[str, str]:
    clean = _CSS_COMMENT_RE.sub(" ", css)
    vars_map: dict[str, str] = {}
    for name, value in _CSS_VAR_DEF_RE.findall(clean):
        key = name.strip().lower()
        val = value.strip()
        if val and key not in vars_map:
            vars_map[key] = val
    return vars_map


def _resolve_css_vars(
    value: str, vars_map: dict[str, str], *, depth: int = 0
) -> tuple[str, list[str], str | None]:
    """Resolve ``var(--name, fallback)`` expressions with cycle protection."""
    if depth >= 8 or "var(" not in value.lower():
        return value, [], None

    unresolved: list[str] = []
    first_var: str | None = None

    def _replace(match: re.Match[str]) -> str:
        nonlocal first_var
        var_name = match.group(1).strip().lower()
        fallback = (match.group(2) or "").strip()
        if first_var is None:
            first_var = var_name
        if var_name in vars_map:
            resolved, child_unresolved, _ = _resolve_css_vars(
                vars_map[var_name], vars_map, depth=depth + 1
            )
            unresolved.extend(child_unresolved)
            return resolved
        if fallback:
            resolved, child_unresolved, _ = _resolve_css_vars(
                fallback, vars_map, depth=depth + 1
            )
            unresolved.extend(child_unresolved)
            return resolved
        unresolved.append(var_name)
        return match.group(0)

    resolved = _VAR_CALL_RE.sub(_replace, value)
    return resolved, unresolved, first_var


# ---------------------------------------------------------------------------
# HTML Parser
# ---------------------------------------------------------------------------


class WebsiteParser(HTMLParser):
    """Extracts structured, classified facts from static HTML markup."""

    def __init__(self, base_url: str = "") -> None:
        super().__init__(convert_charrefs=True)
        self.base_url = base_url
        self._source_type = classify_source(base_url).get("source_type") if base_url else "website"
        self._is_github_profile = self._source_type == "github_profile"
        self.metadata: dict[str, str] = {
            "title": "",
            "description": "",
            "language": "en",
            "canonical_url": "",
        }
        self.tags: list[dict[str, str]] = []
        self.raw_links: list[dict[str, Any]] = []
        self.navigation: list[dict[str, Any]] = []
        self.total_links = 0
        self.duplicate_links_removed = 0
        self.sections: list[dict[str, Any]] = []
        self.assets: list[dict[str, Any]] = []
        self.forms: list[dict[str, Any]] = []
        self.buttons: list[dict[str, Any]] = []
        self.components: list[dict[str, Any]] = []
        self.raw_interactive_count = 0
        self.parser_warnings: list[dict[str, Any]] = []

        self._in_title = False
        self._skip_depth = 0
        self._svg_depth = 0
        self._title_parts: list[str] = []

        self._context_stack: list[str] = []
        self._region_stack: list[dict[str, Any]] = []
        self._picture_depth = 0

        self._anchor: dict[str, Any] | None = None
        self._anchor_text: list[str] = []
        self._anchor_img_alt: list[str] = []

        self._heading: dict[str, Any] | None = None
        self._heading_done = False
        self._heading_text_parts: list[str] = []
        self._section_text: list[str] = []

        self._label_for_map: dict[str, str] = {}
        self._label_stack: list[dict[str, Any]] = []

        # Depth stack prevents nested/unclosed buttons from swallowing sections.
        self._button_stack: list[dict[str, Any]] = []

        self._form_attrs: dict[str, Any] | None = None
        self._form_fields: list[dict[str, Any]] = []
        self._current_field: dict[str, Any] | None = None
        self._field_text: list[str] = []

        self._raw_assets: list[dict[str, Any]] = []
        self._seen_assets: dict[str, dict[str, Any]] = {}
        self._seen_nav: dict[str, dict[str, Any]] = {}
        self._seen_buttons: dict[tuple[str, ...], dict[str, Any]] = {}
        self._seen_components: dict[tuple[str, ...], dict[str, Any]] = {}
        self._oversized_buttons_skipped = 0

    # -- helpers ---------------------------------------------------------
    def _classify_context(
        self,
        attrs: dict[str, str] | None = None,
        label: str = "",
        href: str = "",
    ) -> tuple[str, str, str]:
        """Classify element as website_owned vs platform_chrome with provenance."""
        attrs = attrs or {}
        classes_all = " ".join(
            [*(r["classes"] for r in self._region_stack), (attrs.get("class") or "").lower()]
        )
        ids_all = " ".join(
            [*(r["id"] for r in self._region_stack if r["id"]), (attrs.get("id") or "").lower()]
        )
        roles_all = {r["role"] for r in self._region_stack if r["role"]}
        if attrs.get("role"):
            roles_all.add(attrs["role"].lower())
        label_l = label.strip().lower()
        href_l = href.strip().lower()

        if self._is_github_profile:
            if "footer" in self._context_stack or "contentinfo" in roles_all or "footer" in classes_all:
                return ("platform_chrome", "github_footer", "dom:<footer>")
            if (
                "dialog" in self._context_stack
                or "dialog" in roles_all
                or attrs.get("aria-modal", "").lower() == "true"
                or any(tok in label_l for tok in _GITHUB_ACCOUNT_CONTROL_LABELS)
                or any(tok in label_l for tok in ("block or report", "report abuse", "you signed in with another tab"))
                or href_l.startswith(("/login", "/signup", "https://github.com/login", "https://github.com/signup"))
            ):
                return ("platform_chrome", "github_account_controls", "dom:<account-control>")
            if "markdown-body" in classes_all or "readme" in ids_all or "readme" in classes_all:
                return ("website_owned", "github_readme", "dom:<article.markdown-body>")
            if (
                "pinned-item" in classes_all
                or "user-repositories-list" in ids_all
                or "repo-list" in classes_all
                or label_l in ("pinned", "popular repositories", "repositories")
            ):
                return ("website_owned", "github_repository_cards", "dom:<repository-cards>")
            if (
                "header" in self._context_stack
                or "appheader" in classes_all
                or "header-old" in classes_all
                or "global-nav" in ids_all
                or label_l in _GITHUB_GLOBAL_NAV_LABELS
                or href_l in ("#start-of-content", "/", "https://github.com/")
                or href_l.startswith(("/features", "/enterprise", "/pricing", "/solutions", "/marketplace", "/explore"))
            ):
                return ("platform_chrome", "github_global_navigation", "dom:<header>")
            if (
                "h-card" in classes_all
                or "vcard" in classes_all
                or "user-profile" in classes_all
                or "main" in self._context_stack
            ):
                return ("website_owned", "github_profile", "dom:<main-profile>")
            if "nav" in self._context_stack:
                return ("platform_chrome", "github_global_navigation", "dom:<nav>")
            return ("website_owned", "github_profile", "dom:<profile>")

        if "footer" in self._context_stack or "contentinfo" in roles_all:
            return ("website_owned", "website_footer", "dom:<footer>")
        if "header" in self._context_stack or "nav" in self._context_stack:
            return ("website_owned", "website_navigation", "dom:<header/nav>")
        return ("website_owned", "website_content", "dom:<main>")

    def _nav_category(self, attrs: dict[str, str]) -> str:
        if _is_cta_like(attrs):
            return "cta"
        if "nav" in self._context_stack or "header" in self._context_stack:
            return "primary"
        if "footer" in self._context_stack:
            return "footer"
        return "content"

    def _register_component(
        self,
        component_type: str,
        tag: str,
        role: str,
        accessible_name: str | None,
        selector: str,
        attrs: dict[str, str],
        content_scope: str | None = None,
        classification: str | None = None,
    ) -> None:
        self.raw_interactive_count += 1
        clean_name = _clean_text(accessible_name or "")[:_MAX_CONTROL_LABEL_LEN] or None
        compact = _compact_attrs(attrs)
        if content_scope is None or classification is None:
            ctx_scope, ctx_class, _ = self._classify_context(
                attrs, label=clean_name or "", href=attrs.get("href", "")
            )
            content_scope = content_scope or ctx_scope
            classification = classification or ctx_class

        resolved_type = component_type
        if self._is_github_profile:
            if classification == "github_repository_cards" and resolved_type in ("link", "navigation_link"):
                resolved_type = "repository_card"
            elif clean_name and clean_name.strip().lower() in _GITHUB_PROFILE_ACTION_LABELS and resolved_type in ("button", "cta_link"):
                resolved_type = "profile_action"

        class_sig = _class_signature(attrs)
        pattern_key = (
            resolved_type,
            tag,
            role,
            content_scope,
            class_sig,
        )
        if pattern_key in self._seen_components:
            existing = self._seen_components[pattern_key]
            existing["occurrences"] += 1
            if clean_name and clean_name not in existing["sample_names"] and len(existing["sample_names"]) < 5:
                existing["sample_names"].append(clean_name)
            if selector and selector not in existing["sample_selectors"] and len(existing["sample_selectors"]) < 5:
                existing["sample_selectors"].append(selector)
            return
        entry = {
            "component_type": resolved_type,
            "element_tag": tag,
            "role": role,
            "accessible_name": clean_name,
            "selector": selector,
            "occurrences": 1,
            "content_scope": content_scope,
            "classification": classification,
            "sample_names": [clean_name] if clean_name else [],
            "sample_selectors": [selector] if selector else [],
            "attributes": compact,
        }
        self._seen_components[pattern_key] = entry
        self.components.append(entry)

    def _register_button(
        self,
        label: str,
        button_type: str,
        attrs: dict[str, str],
        tag: str = "button",
        role: str = "button",
        href: str | None = None,
    ) -> None:
        aria_label = _clean_text(attrs.get("aria-label") or "")
        title_attr = _clean_text(attrs.get("title") or "")
        clean_label = _clean_text(label)
        accessible_name = aria_label or clean_label or title_attr
        if len(accessible_name) > _MAX_CONTROL_LABEL_LEN:
            accessible_name = accessible_name[:_MAX_CONTROL_LABEL_LEN].rstrip() + "…"
        display_label = accessible_name
        disabled = "disabled" in attrs or attrs.get("aria-disabled", "").lower() == "true"
        visible = "hidden" not in attrs and attrs.get("aria-hidden", "").lower() != "true"
        selector = _build_selector(tag, attrs)
        compact = _compact_attrs(attrs)

        content_scope, classification, _ = self._classify_context(
            attrs, label=accessible_name, href=href or ""
        )
        self._register_component(
            "cta_link" if tag == "a" else "button",
            tag,
            role,
            accessible_name or None,
            selector,
            attrs,
            content_scope=content_scope,
            classification=classification,
        )

        key = (tag, role, button_type, display_label.lower(), str(disabled), href or "")
        if key in self._seen_buttons:
            self._seen_buttons[key]["occurrences"] += 1
            return
        entry = {
            "label": display_label,
            "type": button_type,
            "disabled": disabled,
            "visible": visible,
            "element_tag": tag,
            "role": role,
            "accessible_name": accessible_name or None,
            "selector": selector,
            "href": href,
            "occurrences": 1,
            "content_scope": content_scope,
            "classification": classification,
            "attributes": compact,
        }
        self._seen_buttons[key] = entry
        self.buttons.append(entry)

    def _register_asset(
        self,
        raw_src: str,
        alt: str = "",
        source_type: str = "img",
        loading: str | None = None,
        declared_width: int | None = None,
        declared_height: int | None = None,
    ) -> None:
        cleaned = (raw_src or "").strip()
        if not cleaned or cleaned.startswith(("javascript:", "about:")):
            return
        if cleaned.startswith("data:"):
            normalized = cleaned[:256]
        else:
            normalized, _ = normalize_url(cleaned, self.base_url)
            if not normalized:
                normalized = cleaned

        if normalized in self._seen_assets:
            existing = self._seen_assets[normalized]
            existing["occurrences"] += 1
            if not existing["alt"] and alt:
                existing["alt"] = alt
            if not existing["loading"] and loading:
                existing["loading"] = loading
            if existing["declared_width"] is None and declared_width is not None:
                existing["declared_width"] = declared_width
            if existing["declared_height"] is None and declared_height is not None:
                existing["declared_height"] = declared_height
            return

        content_scope, classification, _ = self._classify_context(
            {}, label=alt, href=normalized
        )
        # Prioritize user/portfolio images, avatars, banners, diagrams, and screenshots over platform chrome.
        norm_l = normalized.lower()
        if any(
            host in norm_l
            for host in (
                "avatars.githubusercontent.com",
                "raw.githubusercontent.com",
                "camo.githubusercontent.com",
                "user-images.githubusercontent.com",
                "github-production-user-asset",
            )
        ) or classification in ("github_profile", "github_readme", "github_repository_cards"):
            priority_rank = 0
            content_scope = "website_owned"
        elif "github.githubassets.com" in norm_l or content_scope == "platform_chrome":
            priority_rank = 3
            content_scope = "platform_chrome"
        elif (declared_width or 0) >= 64 or (declared_height or 0) >= 64 or bool(_clean_text(alt)):
            priority_rank = 1
        else:
            priority_rank = 2

        entry = {
            "src": cleaned,
            "normalized_url": normalized,
            "final_url": None,
            "alt": _clean_text(alt),
            "source_type": source_type,
            "loading": loading.lower() if loading else None,
            "declared_width": declared_width,
            "declared_height": declared_height,
            "occurrences": 1,
            "content_scope": content_scope,
            "priority_rank": priority_rank,
            "verification_status": "unverified",
            "http_status": None,
            "content_type": None,
            "verification_error": None,
        }
        self._seen_assets[normalized] = entry
        self.assets.append(entry)

    def _flush_anchor(self) -> None:
        if self._anchor is None:
            return
        attrs = self._anchor["attrs"]
        raw_href = self._anchor["href"]
        aria_label = _clean_text(attrs.get("aria-label") or "")
        title_attr = _clean_text(attrs.get("title") or "")
        text_label = _clean_text(" ".join(self._anchor_text))
        img_alt = _clean_text(" ".join(self._anchor_img_alt))
        label = text_label or aria_label or img_alt or title_attr
        accessible_name = aria_label or text_label or img_alt or title_attr or None
        if accessible_name and len(accessible_name) > _MAX_CONTROL_LABEL_LEN:
            accessible_name = accessible_name[:_MAX_CONTROL_LABEL_LEN].rstrip() + "…"
        if label and len(label) > _MAX_CONTROL_LABEL_LEN:
            label = label[:_MAX_CONTROL_LABEL_LEN].rstrip() + "…"

        lowered_href = raw_href.strip().lower()
        if not lowered_href.startswith(("javascript:", "data:", "vbscript:")):
            normalized, is_external = normalize_url(raw_href, self.base_url)
            dedup_key = normalized or raw_href.strip()
            category = self._anchor["category"]
            role = "button" if attrs.get("role", "").lower() == "button" else "link"

            self.total_links += 1
            content_scope, classification, source_provenance = self._classify_context(
                attrs, label=label or raw_href, href=normalized or raw_href
            )
            if dedup_key in self._seen_nav:
                existing = self._seen_nav[dedup_key]
                existing["occurrences"] += 1
                self.duplicate_links_removed += 1
                if _NAV_CATEGORY_PRIORITY[category] > _NAV_CATEGORY_PRIORITY[existing["category"]]:
                    existing["category"] = category
                if (not existing["label"] or existing["label"] == existing["href"]) and label:
                    existing["label"] = label
                if not existing["accessible_name"] and accessible_name:
                    existing["accessible_name"] = accessible_name
                if existing.get("content_scope") == "platform_chrome" and content_scope == "website_owned":
                    existing["content_scope"] = content_scope
                    existing["classification"] = classification
                    existing["source_provenance"] = source_provenance
            else:
                item = {
                    "label": label or raw_href,
                    "href": raw_href,
                    "role": role,
                    "normalized_url": normalized or raw_href,
                    "category": category,
                    "occurrences": 1,
                    "is_external": is_external,
                    "accessible_name": accessible_name,
                    "content_scope": content_scope,
                    "classification": classification,
                    "source_provenance": source_provenance,
                }
                self._seen_nav[dedup_key] = item
                self.navigation.append(item)

            if category == "cta" or role == "button":
                self._register_button(
                    label or raw_href,
                    "link",
                    attrs,
                    tag="a",
                    role=role,
                    href=normalized or raw_href,
                )
            else:
                comp_type = (
                    "navigation_link"
                    if category in ("primary", "footer")
                    else "link"
                )
                self._register_component(
                    comp_type,
                    "a",
                    role,
                    accessible_name or raw_href,
                    _build_selector("a", attrs),
                    attrs,
                    content_scope=content_scope,
                    classification=classification,
                )

        self._anchor = None
        self._anchor_text = []
        self._anchor_img_alt = []

    def _flush_button(self) -> None:
        if not self._button_stack:
            return
        btn = self._button_stack.pop()
        attrs = btn["attrs"]
        raw_text = _clean_text(" ".join(btn["text"]))
        aria_label = _clean_text(attrs.get("aria-label") or "")
        title_attr = _clean_text(attrs.get("title") or "")

        # Never treat a large parent section / heading-wrapping element as a
        # giant button label.
        if btn["has_block_descendant"] or len(raw_text) > _MAX_CONTROL_LABEL_LEN:
            if aria_label or title_attr:
                label = aria_label or title_attr
            else:
                self._oversized_buttons_skipped += 1
                return
        else:
            label = aria_label or raw_text or title_attr

        self._register_button(
            label,
            attrs.get("type", "submit") if btn["tag"] == "button" else attrs.get("role", "button"),
            attrs,
            tag=btn["tag"],
            role=attrs.get("role", "button") or "button",
        )

    def _flush_section(self) -> None:
        if self._heading is None:
            return
        if not self._heading_done:
            self._heading["heading"] = _clean_text(" ".join(self._heading_text_parts))
        text = _clean_text(" ".join(part for part in self._section_text if part))
        self._heading["text"] = text
        heading_str = self._heading.get("heading") or ""
        # Re-evaluate classification using heading + text if needed (e.g., Block or report dialog)
        if self._is_github_profile:
            hl = heading_str.lower()
            if "navigation menu" in hl:
                self._heading["content_scope"] = "platform_chrome"
                self._heading["classification"] = "github_global_navigation"
                self._heading["source_provenance"] = "dom:<header>"
            elif "block or report" in hl or "report abuse" in hl:
                self._heading["content_scope"] = "platform_chrome"
                self._heading["classification"] = "github_account_controls"
                self._heading["source_provenance"] = "dom:<account-control>"
        self.sections.append(self._heading)
        self._heading = None
        self._heading_text_parts = []
        self._section_text = []

    def _flush_field(self, field: dict[str, Any], fallback_text: str = "") -> None:
        attrs = field.pop("_attrs", {})
        elem_id = (attrs.get("id") or "").strip()
        aria_label = _clean_text(attrs.get("aria-label") or "")
        wrapping_label = ""
        if self._label_stack:
            wrapping_label = _clean_text(" ".join(self._label_stack[-1]["parts"]))
        for_label = (
            self._label_for_map.get(elem_id, "")
            or self._label_for_map.get(field["name"], "")
        )
        label = (
            for_label
            or aria_label
            or wrapping_label
            or field["label"]
            or _clean_text(attrs.get("title") or "")
            or fallback_text
        )
        field["label"] = label
        field["accessible_name"] = label or None
        field["selector"] = _build_selector(field.get("_tag", "input"), attrs)
        tag = field.pop("_tag", "input")

        component_type = (
            field["type"]
            if tag == "input" and field["type"] in ("checkbox", "radio", "submit", "button", "reset")
            else tag
        )
        role = (attrs.get("role") or component_type).lower()
        self._register_component(
            component_type,
            tag,
            role,
            label or field["name"] or field["type"],
            field["selector"],
            attrs,
        )
        self._form_fields.append(field)

    def finalize(self) -> None:
        """Close any open elements at EOF."""
        self._flush_anchor()
        while self._button_stack:
            self._flush_button()
        self._flush_section()
        if self._oversized_buttons_skipped:
            self.parser_warnings.append(
                {
                    "code": "oversized_button_skipped",
                    "message": (
                        f"Skipped {self._oversized_buttons_skipped} button-like element(s) "
                        "containing large section content without an accessible aria-label/title."
                    ),
                    "provenance": "observed",
                }
            )

    # -- html.parser hooks ----------------------------------------------
    def handle_starttag(self, tag: str, attrs: list) -> None:
        tag = tag.lower()
        attrs_dict = {key.lower(): (value or "") for key, value in attrs}

        if tag in _SKIP_CONTENT_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth > 0:
            return

        if tag == "svg":
            self._svg_depth += 1

        if tag in ("header", "nav", "footer", "main", "aside", "dialog"):
            self._context_stack.append(tag)
        if tag not in _VOID_TAGS and (
            tag in ("header", "nav", "footer", "main", "aside", "article", "section", "dialog", "form")
            or attrs_dict.get("id")
            or attrs_dict.get("role")
            or attrs_dict.get("aria-modal")
            or any(
                k in (attrs_dict.get("class") or "").lower()
                for k in (
                    "markdown-body",
                    "pinned-item",
                    "vcard",
                    "h-card",
                    "appheader",
                    "header",
                    "footer",
                    "user-profile",
                    "repo-list",
                    "flash",
                )
            )
        ):
            self._region_stack.append(
                {
                    "tag": tag,
                    "classes": (attrs_dict.get("class") or "").lower(),
                    "id": (attrs_dict.get("id") or "").lower(),
                    "role": (attrs_dict.get("role") or "").lower(),
                }
            )
        if tag == "dialog" or attrs_dict.get("role", "").lower() == "dialog" or attrs_dict.get("aria-modal", "").lower() == "true":
            self._register_component(
                "dialog",
                tag,
                attrs_dict.get("role", "dialog").lower() or "dialog",
                attrs_dict.get("aria-label") or attrs_dict.get("title") or None,
                _build_selector(tag, attrs_dict),
                attrs_dict,
            )
        if tag == "picture":
            self._picture_depth += 1

        # Mark any open button as containing block/section markup.
        if self._button_stack and tag in _BLOCK_CONTAINER_TAGS:
            for btn in self._button_stack:
                btn["has_block_descendant"] = True

        # Extract inline CSS background-image URLs on any visible tag.
        inline_style = attrs_dict.get("style", "")
        if inline_style and "url(" in inline_style.lower():
            for bg_url in _BG_URL_RE.findall(inline_style):
                self._register_asset(bg_url, source_type="css_background")

        if tag == "html" and attrs_dict.get("lang"):
            self.metadata["language"] = attrs_dict["lang"]
        elif tag == "title" and self._svg_depth == 0:
            self._in_title = True
            self._title_parts = []
        elif tag == "meta":
            name = (attrs_dict.get("name") or attrs_dict.get("property") or "").lower()
            content = attrs_dict.get("content", "")
            if name == "description" and content:
                self.metadata["description"] = content
            if name and content and (name.startswith("og:") or name.startswith("twitter:")):
                self.tags.append({"name": name, "content": content})
        elif tag == "link" and "canonical" in attrs_dict.get("rel", "").lower().split():
            self.metadata["canonical_url"] = attrs_dict.get("href", "")
        elif tag == "a" and attrs_dict.get("href") is not None:
            if self._anchor is not None:
                self._flush_anchor()
            self._anchor = {
                "href": attrs_dict["href"],
                "attrs": attrs_dict,
                "category": self._nav_category(attrs_dict),
            }
            self._anchor_text = []
            self._anchor_img_alt = []
        elif tag in _HEADING_TAGS:
            self._flush_section()
            sec_scope, sec_class, sec_prov = self._classify_context(attrs_dict)
            self._heading = {
                "heading": "",
                "heading_level": int(tag[1]),
                "text": "",
                "content_scope": sec_scope,
                "classification": sec_class,
                "source_provenance": sec_prov,
            }
            self._heading_done = False
            self._heading_text_parts = []
            self._section_text = []
        elif tag == "img":
            alt = attrs_dict.get("alt", "")
            if self._anchor is not None and alt:
                self._anchor_img_alt.append(alt)
            loading = attrs_dict.get("loading") or None
            width = _parse_int_attr(attrs_dict.get("width"))
            height = _parse_int_attr(attrs_dict.get("height"))
            raw_src = attrs_dict.get("src") or attrs_dict.get("data-src") or ""
            source_type = "picture" if self._picture_depth > 0 else "img"
            if raw_src:
                self._register_asset(
                    raw_src,
                    alt=alt,
                    source_type=source_type,
                    loading=loading,
                    declared_width=width,
                    declared_height=height,
                )
            srcset = attrs_dict.get("srcset") or attrs_dict.get("data-srcset") or ""
            if srcset:
                for candidate in _parse_srcset(srcset):
                    self._register_asset(
                        candidate,
                        alt=alt,
                        source_type="picture" if self._picture_depth > 0 else "srcset",
                        loading=loading,
                        declared_width=width,
                        declared_height=height,
                    )
        elif tag == "source":
            srcset = attrs_dict.get("srcset", "")
            mime = attrs_dict.get("type", "").lower()
            if srcset and (self._picture_depth > 0 or mime.startswith("image/") or not mime):
                for candidate in _parse_srcset(srcset):
                    self._register_asset(
                        candidate,
                        source_type="picture" if self._picture_depth > 0 else "srcset",
                    )
        elif tag == "form":
            self._form_attrs = {
                "method": attrs_dict.get("method", "get").lower(),
                "action": attrs_dict.get("action", ""),
                "selector": _build_selector("form", attrs_dict),
            }
            self._form_fields = []
            self._register_component(
                "form",
                "form",
                attrs_dict.get("role", "form") or "form",
                attrs_dict.get("aria-label") or attrs_dict.get("name") or None,
                self._form_attrs["selector"],
                attrs_dict,
            )
        elif tag == "input":
            input_type = (attrs_dict.get("type") or "text").lower()
            if input_type in ("button", "submit", "reset"):
                self._register_button(
                    attrs_dict.get("value") or attrs_dict.get("aria-label") or input_type,
                    input_type,
                    attrs_dict,
                    tag="input",
                    role="button",
                )
            if self._form_attrs is not None or input_type != "hidden":
                self._flush_field(
                    {
                        "type": input_type,
                        "name": attrs_dict.get("name", ""),
                        "label": attrs_dict.get("placeholder", ""),
                        "required": "required" in attrs_dict,
                        "_attrs": attrs_dict,
                        "_tag": "input",
                    }
                )
        elif tag in ("select", "textarea"):
            self._current_field = {
                "type": tag,
                "name": attrs_dict.get("name", ""),
                "label": attrs_dict.get("placeholder", ""),
                "required": "required" in attrs_dict,
                "_attrs": attrs_dict,
                "_tag": tag,
            }
            self._field_text = []
        elif tag == "label":
            self._label_stack.append(
                {"for": attrs_dict.get("for") or None, "parts": []}
            )
        elif tag == "button":
            self._button_stack.append(
                {
                    "tag": "button",
                    "attrs": attrs_dict,
                    "text": [],
                    "has_block_descendant": False,
                }
            )
        elif attrs_dict.get("role", "").lower() in ("button", "switch", "tab", "combobox"):
            role = attrs_dict["role"].lower()
            if role == "button":
                self._button_stack.append(
                    {
                        "tag": tag,
                        "attrs": attrs_dict,
                        "text": [],
                        "has_block_descendant": False,
                    }
                )
            else:
                self._register_component(
                    "toggle" if role == "switch" else role,
                    tag,
                    role,
                    attrs_dict.get("aria-label") or attrs_dict.get("title") or None,
                    _build_selector(tag, attrs_dict),
                    attrs_dict,
                )
        elif tag == "p" and self._heading is not None:
            self._section_text.append("")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag in _SKIP_CONTENT_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if self._skip_depth > 0:
            return

        if tag == "svg" and self._svg_depth > 0:
            self._svg_depth -= 1

        if tag in ("header", "nav", "footer", "main", "aside", "dialog"):
            if tag in self._context_stack:
                idx = len(self._context_stack) - 1 - self._context_stack[::-1].index(tag)
                self._context_stack.pop(idx)
        for idx in range(len(self._region_stack) - 1, -1, -1):
            if self._region_stack[idx]["tag"] == tag:
                self._region_stack.pop(idx)
                break
        if tag == "picture" and self._picture_depth > 0:
            self._picture_depth -= 1

        if tag == "title" and self._in_title:
            self._in_title = False
            title = _clean_text(" ".join(self._title_parts))
            if title:
                self.metadata["title"] = title
        elif tag == "a" and self._anchor is not None:
            self._flush_anchor()
        elif tag in _HEADING_TAGS and self._heading is not None:
            self._heading["heading"] = _clean_text(" ".join(self._heading_text_parts))
            self._heading_done = True
        elif tag == "form" and self._form_attrs is not None:
            self.forms.append(
                {
                    "method": self._form_attrs["method"],
                    "action": self._form_attrs["action"],
                    "selector": self._form_attrs["selector"],
                    "fields": self._form_fields,
                }
            )
            self._form_attrs = None
            self._form_fields = []
        elif tag in ("select", "textarea") and self._current_field is not None:
            self._flush_field(
                self._current_field,
                fallback_text=_clean_text(" ".join(self._field_text)),
            )
            self._current_field = None
            self._field_text = []
        elif tag == "label" and self._label_stack:
            label_entry = self._label_stack.pop()
            text = _clean_text(" ".join(label_entry["parts"]))
            if text and label_entry["for"]:
                self._label_for_map[label_entry["for"]] = text
        elif self._button_stack and self._button_stack[-1]["tag"] == tag:
            self._flush_button()

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0:
            return
        text = _clean_text(data)
        if not text:
            return

        if self._in_title:
            self._title_parts.append(text)
        if self._svg_depth > 0:
            return

        if self._anchor is not None:
            self._anchor_text.append(text)
        if self._heading is not None:
            if not self._heading_done:
                self._heading_text_parts.append(text)
            elif self._section_text:
                self._section_text[-1] = (self._section_text[-1] + " " + text).strip()
            else:
                self._section_text.append(text)
        if self._label_stack:
            self._label_stack[-1]["parts"].append(text)
        if self._current_field is not None:
            self._field_text.append(text)
        if self._button_stack:
            self._button_stack[-1]["text"].append(text)

    def handle_startendtag(self, tag: str, attrs: list) -> None:
        self.handle_starttag(tag, attrs)
        if tag.lower() not in _VOID_TAGS:
            self.handle_endtag(tag)


# ---------------------------------------------------------------------------
# CSS extraction
# ---------------------------------------------------------------------------


def _extract_css_blocks(html: str) -> str:
    return " ".join(
        re.findall(r"<style[^>]*>(.*?)</style>", html, re.IGNORECASE | re.DOTALL)
    )


def _extract_inline_styles(html: str) -> str:
    return " ".join(re.findall(r"""style\s*=\s*["']([^"']*)["']""", html, re.IGNORECASE))


def _extract_css_background_assets(css: str) -> list[str]:
    clean = _CSS_COMMENT_RE.sub(" ", css)
    urls: list[str] = []
    for raw in _BG_URL_RE.findall(clean):
        cleaned = raw.strip()
        if cleaned and not cleaned.startswith(("javascript:", "about:")):
            urls.append(cleaned)
    return urls


def _is_shadow_token(prop: str, source_var: str | None) -> bool:
    p = prop.lower()
    sv = (source_var or "").lower()
    return any(m in p for m in _SHADOW_MARKERS) or any(m in sv for m in _SHADOW_MARKERS)


def _is_syntax_token(prop: str, source_var: str | None) -> bool:
    p = prop.lower()
    sv = (source_var or "").lower()
    return any(m in p for m in _SYNTAX_MARKERS) or any(m in sv for m in _SYNTAX_MARKERS)


def _extract_colors(
    css: str,
    vars_map: dict[str, str],
    computed_colors: list[tuple[str, str]] | None = None,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    clean = _CSS_COMMENT_RE.sub(" ", css)
    raw_occurrence_count = 0

    # Aggregate strictly by normalized RGBA/HEX value so duplicates are merged.
    by_norm: dict[str, dict[str, Any]] = {}

    def _record_color(
        token: str,
        prop: str,
        is_grad: bool,
        source_var: str | None,
        *,
        from_computed: bool = False,
    ) -> None:
        nonlocal raw_occurrence_count
        norm, fmt, rgb, alpha = _normalize_color(token)
        if not norm:
            return
        raw_occurrence_count += 1
        is_trans = alpha == 0.0
        is_overlay = 0.0 < alpha < 0.85
        is_shadow = _is_shadow_token(prop, source_var)
        is_syntax = _is_syntax_token(prop, source_var)

        bucket = by_norm.get(norm)
        if bucket is None:
            by_norm[norm] = {
                "raw_value": token,
                "normalized_value": norm,
                "format": fmt,
                "rgb": rgb,
                "alpha": alpha,
                "css_property": prop,
                "usage_count": 1,
                "props_seen": {prop},
                "is_transparent": is_trans,
                "is_gradient_stop": is_grad,
                "is_shadow": is_shadow,
                "is_overlay": is_overlay,
                "is_syntax_color": is_syntax,
                "computed_validated": from_computed,
                "source_variable": source_var,
                "role": "transparent" if is_trans else ("gradient" if is_grad else "decorative"),
                "provenance": "observed",
                "confidence": None,
            }
        else:
            bucket["usage_count"] += 1
            bucket["props_seen"].add(prop)
            if from_computed:
                bucket["computed_validated"] = True
            # If any non-shadow/non-syntax/non-gradient usage exists, clear those flags and prefer that property.
            if not is_grad:
                bucket["is_gradient_stop"] = False
            if not is_shadow:
                if bucket["is_shadow"]:
                    bucket["css_property"] = prop
                bucket["is_shadow"] = False
            if not is_syntax:
                if bucket["is_syntax_color"]:
                    bucket["css_property"] = prop
                bucket["is_syntax_color"] = False
            if bucket["source_variable"] is None and source_var:
                bucket["source_variable"] = source_var
            if not is_shadow and not is_syntax and prop in ("background", "background-color", "color", "border-color"):
                bucket["css_property"] = prop

    for prop_raw, val_raw in _CSS_DECL_RE.findall(clean):
        prop = prop_raw.strip().lower()
        if prop not in _COLOR_PROP_NAMES and not prop.startswith("--"):
            continue
        resolved_val, _, source_var = _resolve_css_vars(val_raw.strip(), vars_map)

        gradient_spans: list[tuple[int, int]] = []
        for grad_match in _GRADIENT_RE.finditer(resolved_val):
            gradient_spans.append(grad_match.span())
            for color_match in _COLOR_TOKEN_RE.finditer(grad_match.group(0)):
                token = color_match.group(0).strip().lower()
                _record_color(token, prop, True, source_var)

        for color_match in _COLOR_TOKEN_RE.finditer(resolved_val):
            pos = color_match.start()
            if any(start <= pos < end for start, end in gradient_spans):
                continue
            token = color_match.group(0).strip().lower()
            _record_color(token, prop, False, source_var)

    for raw_c, prop in computed_colors or []:
        token = raw_c.strip().lower()
        if token:
            _record_color(token, prop.strip().lower(), False, None, from_computed=True)

    entries = sorted(
        by_norm.values(),
        key=lambda e: (e["computed_validated"], e["usage_count"]),
        reverse=True,
    )

    # Assign semantic roles conservatively, excluding shadows, overlays, syntax colors, and gradients.
    assigned_roles: set[str] = set()
    assigned_norm_values: set[str] = set()

    def _assign_role(
        role_name: str, candidate: dict[str, Any], base_confidence: float
    ) -> None:
        if role_name in assigned_roles or candidate["normalized_value"] in assigned_norm_values:
            return
        conf = base_confidence
        if candidate["computed_validated"]:
            conf = min(0.95, round(conf + 0.12, 2))
        if candidate["source_variable"]:
            conf = min(0.95, round(conf + 0.05, 2))
        candidate["role"] = role_name
        candidate["provenance"] = "inferred"
        candidate["confidence"] = conf
        assigned_roles.add(role_name)
        assigned_norm_values.add(candidate["normalized_value"])

    semantic_candidates = [
        e
        for e in entries
        if not e["is_transparent"]
        and not e["is_gradient_stop"]
        and not e["is_shadow"]
        and not e["is_overlay"]
        and not e["is_syntax_color"]
        and e["rgb"] is not None
    ]

    # 1. Background: prefer computed-validated or highest-usage background declaration.
    bg_candidates = [
        e
        for e in semantic_candidates
        if e["css_property"] in ("background", "background-color")
        or "background-color" in e["props_seen"]
        or "background" in e["props_seen"]
    ]
    if bg_candidates:
        _assign_role("background", bg_candidates[0], 0.78)
    else:
        lights = [e for e in semantic_candidates if _color_luminance(e["rgb"]) >= 0.8]
        if lights:
            _assign_role("background", lights[0], 0.62)

    # 2. Text: prefer computed-validated or highest-usage foreground `color` declaration.
    text_candidates = [
        e
        for e in semantic_candidates
        if ("color" in e["props_seen"] or e["css_property"] == "color")
        and e["normalized_value"] not in assigned_norm_values
    ]
    if text_candidates:
        _assign_role("text", text_candidates[0], 0.78)
    else:
        darks = [
            e
            for e in semantic_candidates
            if _color_luminance(e["rgb"]) <= 0.25
            and e["normalized_value"] not in assigned_norm_values
        ]
        if darks:
            _assign_role("text", darks[0], 0.6)

    # 3. Border: highest-usage border/outline color.
    border_candidates = [
        e
        for e in semantic_candidates
        if any(p.startswith(("border", "outline")) for p in e["props_seen"])
        and e["normalized_value"] not in assigned_norm_values
    ]
    if border_candidates:
        _assign_role("border", border_candidates[0], 0.75)

    # 4. CTA: saturated color observed on CTA/button computed styles or btn/cta variables.
    cta_candidates = [
        e
        for e in semantic_candidates
        if e["normalized_value"] not in assigned_norm_values
        and _color_saturation(e["rgb"]) >= 0.25
        and (
            "cta-background" in e["props_seen"]
            or (
                e["source_variable"]
                and any(tok in e["source_variable"].lower() for tok in ("btn", "cta", "action"))
            )
        )
    ]
    if cta_candidates:
        _assign_role("cta", cta_candidates[0], 0.72)

    # 5. Primary / Secondary / Accent: require sufficient evidence (usage >= 2 or computed_validated).
    saturated = sorted(
        [
            e
            for e in semantic_candidates
            if e["normalized_value"] not in assigned_norm_values
            and _color_saturation(e["rgb"]) >= 0.25
        ],
        key=lambda e: (
            e["computed_validated"],
            _color_saturation(e["rgb"]) * 0.6 + min(e["usage_count"], 10) / 10.0 * 0.4,
        ),
        reverse=True,
    )
    for role_name, confidence, min_evidence in (
        ("primary", 0.68, True),
        ("secondary", 0.58, True),
        ("accent", 0.5, False),
    ):
        for candidate in saturated:
            if candidate["normalized_value"] in assigned_norm_values:
                continue
            if min_evidence and not (candidate["computed_validated"] or candidate["usage_count"] >= 2):
                continue
            _assign_role(role_name, candidate, confidence)
            break

    stats = {
        "raw_colors": raw_occurrence_count,
        "semantic_color_tokens": len(assigned_roles),
        "transparent_colors": sum(1 for e in entries if e["is_transparent"]),
        "gradient_colors": sum(1 for e in entries if e["is_gradient_stop"]),
    }

    output = [
        {
            "value": _observed(
                e["raw_value"],
                _METHOD_PLAYWRIGHT if e["computed_validated"] and e["usage_count"] == 1 else _METHOD_CSS,
            ),
            "css_property": _observed(
                e["css_property"],
                _METHOD_PLAYWRIGHT if e["computed_validated"] and e["usage_count"] == 1 else _METHOD_CSS,
            ),
            "usage_count": _observed(e["usage_count"], _METHOD_CSS),
            "normalized_value": e["normalized_value"],
            "format": e["format"],
            "role": e["role"],
            "is_transparent": e["is_transparent"],
            "is_gradient_stop": e["is_gradient_stop"],
            "is_shadow": e["is_shadow"],
            "is_overlay": e["is_overlay"],
            "is_syntax_color": e["is_syntax_color"],
            "computed_validated": e["computed_validated"],
            "source_variable": e["source_variable"],
            "provenance": e["provenance"],
            "confidence": e["confidence"],
        }
        for e in entries
    ]
    return output, stats


def _parse_font_weight(raw: str) -> int | None:
    lowered = raw.strip().lower()
    if lowered in _FONT_WEIGHT_KEYWORDS:
        return _FONT_WEIGHT_KEYWORDS[lowered]
    if lowered.isdigit():
        val = int(lowered)
        return val if 100 <= val <= 900 else None
    return None


def _to_px(amount: float, unit: str) -> float:
    unit_lower = unit.lower()
    if unit_lower in ("rem", "em"):
        return round(amount * 16.0, 2)
    return round(amount, 2)


def _split_font_stack(raw_decl: str) -> list[str]:
    return [part.strip().strip("'\"") for part in raw_decl.split(",") if part.strip()]


def _extract_typography(
    css: str, vars_map: dict[str, str]
) -> tuple[dict[str, Any], dict[str, int]]:
    clean = _CSS_COMMENT_RE.sub(" ", css)

    raw_declarations: list[str] = []
    resolved_families: list[str] = []
    fallback_fonts: list[str] = []
    unresolved_vars: list[str] = []

    def _add_unique(target: list[str], value: str) -> None:
        if value and value.lower() not in {existing.lower() for existing in target}:
            target.append(value)

    for raw in _FONT_FAMILY_RE.findall(clean):
        cleaned_decl = raw.strip()
        if not cleaned_decl:
            continue
        _add_unique(raw_declarations, cleaned_decl)
        resolved_decl, unresolved, _ = _resolve_css_vars(cleaned_decl, vars_map)
        for u_var in unresolved:
            _add_unique(unresolved_vars, u_var)
        for token in _split_font_stack(resolved_decl):
            if token.lower().startswith("var("):
                var_match = _VAR_CALL_RE.search(token)
                if var_match:
                    _add_unique(unresolved_vars, var_match.group(1).strip().lower())
                else:
                    _add_unique(unresolved_vars, token)
            elif token.lower() in _GENERIC_FONTS:
                _add_unique(fallback_fonts, token)
            else:
                _add_unique(resolved_families, token)

    sizes: set[float] = set()
    for amount, unit in _FONT_SIZE_RE.findall(clean):
        sizes.add(_to_px(float(amount), unit))

    weights: set[int] = set()
    for raw_w in _FONT_WEIGHT_RE.findall(clean):
        parsed_w = _parse_font_weight(raw_w)
        if parsed_w is not None:
            weights.add(parsed_w)

    line_heights_px: set[float] = set()
    line_heights_raw: list[str] = []
    for amount, unit in _LINE_HEIGHT_RE.findall(clean):
        raw_lh = f"{amount}{unit}"
        _add_unique(line_heights_raw, raw_lh)
        if unit.lower() == "px":
            line_heights_px.add(round(float(amount), 2))
        elif unit.lower() in ("rem", "em"):
            line_heights_px.add(_to_px(float(amount), unit))

    letter_spacings: list[str] = []
    for ls in _LETTER_SPACING_RE.findall(clean):
        _add_unique(letter_spacings, ls.strip().lower())

    # Hierarchy categorization from CSS rule blocks.
    hierarchy: list[dict[str, Any]] = []
    seen_hierarchy: set[tuple[str, str]] = set()
    for selector_raw, body in _CSS_RULE_RE.findall(clean):
        selector = _clean_text(selector_raw)
        if not selector or selector.startswith("@"):
            continue
        sel_lower = selector.lower()
        if re.search(r"\bh[1-6]\b", sel_lower):
            category = "heading"
        elif re.search(r"\b(button|\.btn|\.cta)\b", sel_lower):
            category = "button"
        elif re.search(r"\blabel\b", sel_lower):
            category = "label"
        elif re.search(r"\b(body|p)\b", sel_lower):
            category = "body"
        else:
            continue

        ff_match = _FONT_FAMILY_RE.search(body)
        fs_match = _FONT_SIZE_RE.search(body)
        fw_match = _FONT_WEIGHT_RE.search(body)
        lh_match = _LINE_HEIGHT_RE.search(body)
        ls_match = _LETTER_SPACING_RE.search(body)
        if not any((ff_match, fs_match, fw_match, lh_match, ls_match)):
            continue

        family_val: str | None = None
        if ff_match:
            res_ff, _, _ = _resolve_css_vars(ff_match.group(1), vars_map)
            for token in _split_font_stack(res_ff):
                if token.lower() not in _GENERIC_FONTS and not token.lower().startswith("var("):
                    family_val = token
                    break

        key = (category, selector[:80])
        if key in seen_hierarchy:
            continue
        seen_hierarchy.add(key)
        hierarchy.append(
            {
                "category": category,
                "selector": selector[:80],
                "font_family": family_val,
                "font_size_px": _to_px(float(fs_match.group(1)), fs_match.group(2)) if fs_match else None,
                "font_weight": _parse_font_weight(fw_match.group(1)) if fw_match else None,
                "line_height": f"{lh_match.group(1)}{lh_match.group(2)}" if lh_match else None,
                "letter_spacing": ls_match.group(1).strip().lower() if ls_match else None,
                "provenance": "observed",
            }
        )
        if len(hierarchy) >= 30:
            break

    typography = {
        "font_families": _observed(resolved_families, _METHOD_CSS),
        "font_sizes_px": _observed(sorted(sizes), _METHOD_CSS),
        "font_weights": _observed(sorted(weights), _METHOD_CSS),
        "line_heights_px": _observed(sorted(line_heights_px), _METHOD_CSS),
        "raw_font_declarations": raw_declarations[:40],
        "resolved_font_families": resolved_families[:20],
        "fallback_fonts": fallback_fonts[:20],
        "unresolved_variables": unresolved_vars[:20],
        "letter_spacings": letter_spacings[:20],
        "line_heights_raw": line_heights_raw[:20],
        "hierarchy": hierarchy,
    }
    stats = {
        "raw_font_declarations": len(raw_declarations),
        "resolved_font_families": len(resolved_families),
        "fallback_fonts_filtered": len(fallback_fonts),
    }
    return typography, stats


# ---------------------------------------------------------------------------
# Payload builder
# ---------------------------------------------------------------------------


def build_analysis_payload(
    requested_url: str,
    final_url: str,
    status_code: int,
    html: str,
    inspected_at: str | None = None,
    source_method: str = _METHOD_HTTP,
    external_css: str = "",
    external_css_error: str | None = None,
    asset_verification: dict[str, dict[str, Any]] | None = None,
    browser_result: dict[str, Any] | None = None,
    max_verified_assets: int = MAX_VERIFIED_ASSETS,
) -> dict[str, Any]:
    """Parse an HTML document into an ``AnalysisResult``-shaped payload."""
    parser = WebsiteParser(base_url=final_url)
    parser.feed(html)
    parser.close()
    parser.finalize()

    # JavaScript-rendered pages (React/Vue shells) contain no content in the
    # static HTML: the real DOM only exists after the browser runs the app's
    # JavaScript. When the browser pass verified the page and captured the
    # rendered DOM, adopt its sections/navigation/controls where the static
    # parse found none — same parser, same schema, disclosed below.
    rendered_dom_adopted: list[str] = []
    if browser_result and browser_result.get("status") == "verified":
        _rendered_html = str(browser_result.get("rendered_html") or "")
        _needs_rendered = not (
            parser.sections and parser.navigation and parser.buttons
        )
        if _rendered_html and _needs_rendered:
            _rendered_parser = WebsiteParser(base_url=final_url)
            _rendered_parser.feed(_rendered_html)
            _rendered_parser.close()
            _rendered_parser.finalize()
            for _attr in ("sections", "navigation", "buttons", "components", "forms"):
                if not getattr(parser, _attr) and getattr(_rendered_parser, _attr):
                    setattr(parser, _attr, getattr(_rendered_parser, _attr))
                    rendered_dom_adopted.append(_attr)

    inspected = inspected_at or datetime.now(timezone.utc).isoformat()
    css = _extract_css_blocks(html) + " " + _extract_inline_styles(html)
    if external_css:
        css = css + " " + external_css

    # Register CSS background-image assets before capping.
    for bg_url in _extract_css_background_assets(css):
        parser._register_asset(bg_url, source_type="css_background")  # noqa: SLF001

    vars_map = _collect_css_vars(css)
    computed_colors = (
        browser_result.get("computed_colors", [])
        if browser_result and browser_result.get("status") == "verified"
        else None
    )
    colors, color_stats = _extract_colors(css, vars_map, computed_colors=computed_colors)
    typography, typo_stats = _extract_typography(css, vars_map)

    # Merge computed browser typography/fonts/loaded_font_faces if Playwright rendering succeeded.
    typography_method = _METHOD_CSS
    if browser_result and browser_result.get("status") == "verified":
        known_fonts = {f.lower() for f in typography["resolved_font_families"]}
        for font in browser_result.get("computed_fonts", []):
            if font.lower() in _GENERIC_FONTS:
                continue
            if font.lower() not in known_fonts:
                typography["resolved_font_families"].append(font)
                typography["font_families"]["value"].append(font)
                known_fonts.add(font.lower())
                typography_method = _METHOD_PLAYWRIGHT
        for face in browser_result.get("loaded_font_faces", []):
            if isinstance(face, dict) and face.get("family"):
                typography.setdefault("loaded_font_faces", []).append(
                    {
                        "family": str(face["family"]),
                        "status": str(face.get("status") or "loaded"),
                        "weight": str(face["weight"]) if face.get("weight") is not None else None,
                        "style": str(face["style"]) if face.get("style") is not None else None,
                    }
                )
        computed_typo = browser_result.get("computed_typography") or {}
        if computed_typo:
            typography_method = _METHOD_PLAYWRIGHT
            existing_sizes = set(typography["font_sizes_px"]["value"])
            for s in computed_typo.get("font_sizes_px", []):
                if isinstance(s, (int, float)):
                    existing_sizes.add(round(float(s), 2))
            typography["font_sizes_px"]["value"] = sorted(existing_sizes)

            existing_weights = set(typography["font_weights"]["value"])
            for w in computed_typo.get("font_weights", []):
                if isinstance(w, int):
                    existing_weights.add(w)
            typography["font_weights"]["value"] = sorted(existing_weights)

            existing_lh = set(typography["line_heights_px"]["value"])
            for lh in computed_typo.get("line_heights_px", []):
                if isinstance(lh, (int, float)):
                    existing_lh.add(round(float(lh), 2))
            typography["line_heights_px"]["value"] = sorted(existing_lh)

            known_ls = {x.lower() for x in typography["letter_spacings"]}
            for ls in computed_typo.get("letter_spacings", []):
                ls_s = str(ls).strip().lower()
                if ls_s and ls_s not in known_ls:
                    typography["letter_spacings"].append(ls_s)
                    known_ls.add(ls_s)

            seen_h = {(h["category"], h["selector"]) for h in typography["hierarchy"]}
            for entry in computed_typo.get("hierarchy", []):
                key = (entry["category"], entry["selector"])
                if key not in seen_h and len(typography["hierarchy"]) < 30:
                    seen_h.add(key)
                    typography["hierarchy"].append(entry)

        typo_stats["resolved_font_families"] = len(typography["resolved_font_families"])

    unavailable_typo: list[str] = []
    if not typography["resolved_font_families"]:
        unavailable_typo.append("font_families")
    if not typography["font_sizes_px"]["value"]:
        unavailable_typo.append("font_sizes_px")
    if not typography["font_weights"]["value"]:
        unavailable_typo.append("font_weights")
    if not typography["line_heights_px"]["value"]:
        unavailable_typo.append("line_heights_px")
    if not typography["letter_spacings"]:
        unavailable_typo.append("letter_spacings")
    typography["unavailable_fields"] = unavailable_typo

    if typo_stats["raw_font_declarations"] == 0 and typography["resolved_font_families"]:
        typography["source_summary"] = (
            "Resolved from Playwright computed browser styles "
            "(0 static CSS font-family declarations parsed)."
        )
    elif typo_stats["raw_font_declarations"] > 0 and typography_method == _METHOD_PLAYWRIGHT:
        typography["source_summary"] = (
            f"Combined {typo_stats['raw_font_declarations']} static CSS declaration(s) "
            "with Playwright computed browser styles."
        )
    elif typo_stats["raw_font_declarations"] > 0:
        typography["source_summary"] = (
            f"Parsed from {typo_stats['raw_font_declarations']} static CSS font-family declaration(s)."
        )
    else:
        typography["source_summary"] = "NOT OBSERVED (no static or computed typography styles resolved)."

    # Merge asset verification results without fabricating verification.
    if asset_verification:
        for asset in parser.assets:
            info = asset_verification.get(asset["normalized_url"])
            if info:
                asset["verification_status"] = info.get("status", "unverified")
                asset["http_status"] = info.get("http_status")
                asset["final_url"] = info.get("final_url")
                asset["content_type"] = info.get("content_type")
                asset["verification_error"] = info.get("error")

    # Cross-check Playwright real failed network requests for any unverified assets.
    if browser_result and browser_result.get("status") == "verified":
        failed_map: dict[str, int] = {}
        for item in browser_result.get("failed_requests", []):
            parts = str(item).split(" ", 1)
            if len(parts) == 2 and parts[0].isdigit():
                failed_map[parts[1].strip()] = int(parts[0])
        for asset in parser.assets:
            if asset["verification_status"] in ("unverified", "skipped"):
                norm_u = asset.get("normalized_url") or ""
                if norm_u in failed_map:
                    code = failed_map[norm_u]
                    asset["http_status"] = code
                    asset["final_url"] = norm_u
                    if code in (401, 403, 429):
                        asset["verification_status"] = "blocked"
                        asset["verification_error"] = f"Browser observed HTTP {code}"
                    else:
                        asset["verification_status"] = "broken"
                        asset["verification_error"] = f"Browser observed HTTP {code}"

    # Sort assets by priority so visible portfolio/README assets appear first.
    parser.assets.sort(key=lambda a: (a.get("priority_rank") if a.get("priority_rank") is not None else 2))

    counts: dict[str, int] = {}
    limits_hit: list[str] = []

    raw_nav_count = len(parser.navigation)
    raw_asset_count = len(parser.assets)
    raw_component_pattern_count = len(parser.components)

    navigation = _cap(parser.navigation, "navigation", counts, limits_hit)
    sections = _cap(parser.sections, "sections", counts, limits_hit)
    colors = _cap(colors, "colors", counts, limits_hit)
    assets = _cap(parser.assets, "assets", counts, limits_hit)
    forms = _cap(parser.forms, "forms", counts, limits_hit)
    buttons = _cap(parser.buttons, "buttons", counts, limits_hit)
    components = _cap(parser.components, "components", counts, limits_hit)
    tags = _cap(parser.tags, "tags", counts, limits_hit)
    typography["font_families"] = _observed(
        _cap(list(typography["font_families"]["value"]), "font_families", counts, limits_hit),
        typography_method,
    )
    typography["font_sizes_px"] = _observed(
        _cap(list(typography["font_sizes_px"]["value"]), "font_sizes_px", counts, limits_hit),
        typography_method,
    )
    typography["font_weights"] = _observed(
        _cap(list(typography["font_weights"]["value"]), "font_weights", counts, limits_hit),
        typography_method,
    )
    typography["line_heights_px"] = _observed(
        _cap(
            list(typography["line_heights_px"]["value"]),
            "line_heights_px",
            counts,
            limits_hit,
        ),
        typography_method,
    )

    warnings: list[dict[str, Any]] = list(parser.parser_warnings)
    if rendered_dom_adopted:
        warnings.append(
            {
                "code": "rendered_dom_used",
                "message": (
                    "Static HTML contained no "
                    + ", ".join(rendered_dom_adopted)
                    + "; used the browser-rendered DOM (post-JavaScript)."
                ),
                "provenance": "observed",
            }
        )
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
    if typography["unresolved_variables"]:
        warnings.append(
            {
                "code": "unresolved_font_variables",
                "message": (
                    f"{len(typography['unresolved_variables'])} font CSS variable(s) "
                    "could not be resolved statically."
                ),
                "provenance": "observed",
            }
        )

    verified_assets = sum(1 for a in parser.assets if a["verification_status"] == "verified")
    broken_assets = sum(1 for a in parser.assets if a["verification_status"] == "broken")
    blocked_assets = sum(1 for a in parser.assets if a["verification_status"] == "blocked")
    unverified_assets = sum(
        1 for a in parser.assets if a["verification_status"] in ("unverified", "skipped")
    )
    asset_cap_reached = raw_asset_count > max_verified_assets and unverified_assets > 0
    if asset_cap_reached:
        warnings.append(
            {
                "code": "asset_verification_cap_reached",
                "message": (
                    f"Asset verification cap of {max_verified_assets} reached; "
                    f"{unverified_assets} lower-priority asset(s) remain unverified."
                ),
                "provenance": "observed",
            }
        )

    if broken_assets:
        warnings.append(
            {
                "code": "broken_assets_detected",
                "message": f"{broken_assets} referenced image asset(s) failed availability verification.",
                "provenance": "observed",
            }
        )

    # Responsive & layout observations — strictly honest.
    browser_status = "skipped"
    browser_skip_reason: str | None = (
        "Static HTML analysis does not run a browser; responsive checks were skipped."
    )
    console_errors: list[str] = []
    failed_requests: list[str] = []
    responsive_obs: dict[str, Any] = _observed([], _METHOD_HTML)
    layout_obs: dict[str, Any] = _observed([], _METHOD_HTML)

    if browser_result is not None:
        browser_status = browser_result.get("status", "skipped")
        browser_skip_reason = browser_result.get("skip_reason")
        console_errors = list(browser_result.get("console_errors", []))[:MAX_BROWSER_ERRORS]
        failed_requests = list(browser_result.get("failed_requests", []))[:MAX_BROWSER_ERRORS]
        if browser_status == "verified":
            responsive_obs = _observed(browser_result.get("responsive", []), _METHOD_PLAYWRIGHT)
            layout_obs = _observed(browser_result.get("layout", []), _METHOD_PLAYWRIGHT)
        else:
            responsive_obs = {
                "provenance": "unavailable",
                "value": None,
                "reason": browser_skip_reason or "Browser rendering was unavailable.",
            }
            layout_obs = {
                "provenance": "unavailable",
                "value": None,
                "reason": browser_skip_reason or "Browser rendering was unavailable.",
            }
            warnings.append(
                {
                    "code": "browser_analysis_skipped",
                    "message": browser_skip_reason or "Browser analysis skipped.",
                    "provenance": "observed",
                }
            )

    website_owned_links = sum(
        1 for n in parser.navigation if n.get("content_scope", "website_owned") == "website_owned"
    )
    platform_chrome_links = sum(
        1 for n in parser.navigation if n.get("content_scope") == "platform_chrome"
    )
    website_owned_sections = sum(
        1 for s in parser.sections if s.get("content_scope", "website_owned") == "website_owned"
    )
    platform_chrome_sections = sum(
        1 for s in parser.sections if s.get("content_scope") == "platform_chrome"
    )

    metrics = {
        "total_links": parser.total_links,
        "unique_links": raw_nav_count,
        "duplicate_links_removed": parser.duplicate_links_removed,
        "website_owned_links": website_owned_links,
        "platform_chrome_links": platform_chrome_links,
        "website_owned_sections": website_owned_sections,
        "platform_chrome_sections": platform_chrome_sections,
        "raw_colors": color_stats["raw_colors"],
        "semantic_color_tokens": color_stats["semantic_color_tokens"],
        "transparent_colors": color_stats["transparent_colors"],
        "gradient_colors": color_stats["gradient_colors"],
        "raw_font_declarations": typo_stats["raw_font_declarations"],
        "resolved_font_families": typo_stats["resolved_font_families"],
        "fallback_fonts_filtered": typo_stats["fallback_fonts_filtered"],
        "raw_interactive_elements": parser.raw_interactive_count,
        "unique_component_patterns": raw_component_pattern_count,
        "extracted_assets": raw_asset_count,
        "verified_assets": verified_assets,
        "broken_assets": broken_assets,
        "blocked_assets": blocked_assets,
        "unverified_assets": unverified_assets,
        "asset_verification_cap": max_verified_assets,
        "asset_verification_cap_reached": asset_cap_reached,
        "analysis_mode": "browser_verified" if browser_status == "verified" else "static",
        "browser_status": browser_status,
        "browser_skip_reason": browser_skip_reason,
        "console_errors": console_errors,
        "failed_requests": failed_requests,
    }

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
                    "normalized_url": item["normalized_url"],
                    "category": item["category"],
                    "occurrences": item["occurrences"],
                    "is_external": item["is_external"],
                    "accessible_name": item["accessible_name"],
                    "content_scope": item.get("content_scope", "website_owned"),
                    "classification": item.get("classification"),
                    "source_provenance": item.get("source_provenance"),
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
                    "content_scope": item.get("content_scope", "website_owned"),
                    "classification": item.get("classification"),
                    "source_provenance": item.get("source_provenance"),
                }
                for item in sections
            ]
        ),
        "typography": _observed(typography, typography_method),
        "colors": _observed(colors, _METHOD_CSS),
        "layout": layout_obs,
        "assets": _observed(
            [
                {
                    "src": _observed(item["src"]),
                    "alt": _observed(item["alt"]),
                    "rendered_width_px": _inferred(0.0, 0.1, "static-html-no-layout"),
                    "rendered_height_px": _inferred(0.0, 0.1, "static-html-no-layout"),
                    "normalized_url": item["normalized_url"],
                    "final_url": item.get("final_url"),
                    "source_type": item["source_type"],
                    "loading": item["loading"],
                    "declared_width": item["declared_width"],
                    "declared_height": item["declared_height"],
                    "occurrences": item["occurrences"],
                    "content_scope": item.get("content_scope", "website_owned"),
                    "priority_rank": item.get("priority_rank"),
                    "verification_status": item["verification_status"],
                    "http_status": item["http_status"],
                    "content_type": item["content_type"],
                    "verification_error": item["verification_error"],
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
                        "selector": form["selector"],
                        "fields": _observed(
                            [
                                {
                                    "type": _observed(field["type"]),
                                    "name": _observed(field["name"]),
                                    "label": _observed(field["label"]),
                                    "required": _observed(field["required"]),
                                    "accessible_name": field["accessible_name"],
                                    "selector": field["selector"],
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
                        "element_tag": button["element_tag"],
                        "role": button["role"],
                        "accessible_name": button["accessible_name"],
                        "selector": button["selector"],
                        "href": button["href"],
                        "occurrences": button["occurrences"],
                        "content_scope": button.get("content_scope", "website_owned"),
                        "classification": button.get("classification"),
                        "attributes": button["attributes"],
                    }
                    for button in buttons
                ]
            ),
            "components": components,
            "raw_element_count": parser.raw_interactive_count,
            "unique_pattern_count": raw_component_pattern_count,
        },
        "responsive": responsive_obs,
        "warnings": warnings,
        "truncation": {
            "truncated": bool(limits_hit),
            "limits_hit": limits_hit,
            "counts": counts,
        },
        "metrics": metrics,
    }


# ---------------------------------------------------------------------------
# External stylesheet & safe bounded asset verification
# ---------------------------------------------------------------------------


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
    """Fetch linked stylesheets safely (SSRF-checked, capped, best-effort)."""
    targets: list[str] = []
    seen: set[str] = set()
    found = 0
    for href in stylesheet_hrefs(html):
        if not href or href.startswith(("data:", "javascript:", "#")):
            continue
        try:
            resolved = str(httpx.URL(base_url).join(href))
        except Exception:  # noqa: BLE001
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
            response = await client.get(target, timeout=STYLESHEET_TIMEOUT_SECONDS)
        except Exception:  # noqa: BLE001
            continue
        if response.status_code != 200:
            continue
        parts.append(
            response.content[:MAX_STYLESHEET_BYTES].decode("utf-8", errors="replace")
        )
        fetched += 1
    return " \n ".join(parts), found, fetched


async def verify_asset_urls(
    client: httpx.AsyncClient,
    urls: list[str],
    *,
    max_verified_assets: int = MAX_VERIFIED_ASSETS,
) -> dict[str, dict[str, Any]]:
    """Verify referenced asset URLs with bounded concurrency and SSRF checks."""
    results: dict[str, dict[str, Any]] = {}
    unique_urls: list[str] = []
    seen: set[str] = set()
    for url in urls:
        if url in seen:
            continue
        seen.add(url)
        unique_urls.append(url)

    semaphore = asyncio.Semaphore(ASSET_VERIFY_CONCURRENCY)

    async def _probe(target_url: str) -> None:
        if target_url.startswith("data:"):
            results[target_url] = {
                "status": "unverified",
                "http_status": None,
                "final_url": None,
                "content_type": None,
                "error": "Inline data URI (not fetched over network).",
            }
            return
        if not target_url.startswith(("http://", "https://")):
            results[target_url] = {
                "status": "skipped",
                "http_status": None,
                "final_url": None,
                "content_type": None,
                "error": "Non-HTTP(S) asset URL.",
            }
            return
        if not is_safe_url(target_url):
            results[target_url] = {
                "status": "blocked",
                "http_status": None,
                "final_url": None,
                "content_type": None,
                "error": "Blocked by SSRF policy.",
            }
            return

        async with semaphore:
            current = target_url
            for _ in range(ASSET_MAX_REDIRECTS + 1):
                try:
                    response = await client.head(
                        current, timeout=ASSET_VERIFY_TIMEOUT_SECONDS
                    )
                    if response.status_code in (403, 405, 501):
                        async with client.stream(
                            "GET",
                            current,
                            headers={"Range": "bytes=0-0"},
                            timeout=ASSET_VERIFY_TIMEOUT_SECONDS,
                        ) as stream_resp:
                            status_code = stream_resp.status_code
                            content_type = stream_resp.headers.get("content-type")
                            location = stream_resp.headers.get("location")
                    else:
                        status_code = response.status_code
                        content_type = response.headers.get("content-type")
                        location = response.headers.get("location")
                except Exception as exc:  # noqa: BLE001
                    results[target_url] = {
                        "status": "broken",
                        "http_status": None,
                        "final_url": current,
                        "content_type": None,
                        "error": f"Request failed: {type(exc).__name__}",
                    }
                    return

                if status_code in (301, 302, 303, 307, 308) and location:
                    try:
                        next_url = str(httpx.URL(current).join(location))
                    except Exception:  # noqa: BLE001
                        results[target_url] = {
                            "status": "broken",
                            "http_status": status_code,
                            "final_url": current,
                            "content_type": content_type,
                            "error": "Invalid redirect URL.",
                        }
                        return
                    if not is_safe_url(next_url):
                        results[target_url] = {
                            "status": "blocked",
                            "http_status": status_code,
                            "final_url": next_url,
                            "content_type": content_type,
                            "error": "Redirect target blocked by SSRF policy.",
                        }
                        return
                    current = next_url
                    continue

                if 200 <= status_code < 300:
                    results[target_url] = {
                        "status": "verified",
                        "http_status": status_code,
                        "final_url": current,
                        "content_type": content_type,
                        "error": None,
                    }
                elif status_code in (401, 403, 429):
                    results[target_url] = {
                        "status": "blocked",
                        "http_status": status_code,
                        "final_url": current,
                        "content_type": content_type,
                        "error": f"HTTP {status_code} access denied/rate-limited.",
                    }
                else:
                    results[target_url] = {
                        "status": "broken",
                        "http_status": status_code,
                        "final_url": current,
                        "content_type": content_type,
                        "error": f"HTTP {status_code}",
                    }
                return

            results[target_url] = {
                "status": "broken",
                "http_status": None,
                "final_url": current,
                "content_type": None,
                "error": "Too many redirects.",
            }

    cap = max(1, max_verified_assets)
    to_check = unique_urls[:cap]
    for skipped_url in unique_urls[cap:]:
        results[skipped_url] = {
            "status": "unverified",
            "http_status": None,
            "final_url": None,
            "content_type": None,
            "error": f"Unverified (exceeds verification cap of {cap} assets).",
        }

    if to_check:
        await asyncio.gather(*(_probe(url) for url in to_check))
    return results


# ---------------------------------------------------------------------------
# Optional Playwright-based responsive & computed-style verification
# ---------------------------------------------------------------------------


def _probe_playwright() -> tuple[bool, str | None]:
    if _PLAYWRIGHT_PROBE["checked"]:
        return bool(_PLAYWRIGHT_PROBE["ready"]), _PLAYWRIGHT_PROBE["reason"]
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as pw:
            ready = Path(pw.chromium.executable_path).is_file()
            _PLAYWRIGHT_PROBE["ready"] = ready
            _PLAYWRIGHT_PROBE["reason"] = (
                None if ready else "Playwright Chromium binary is not installed."
            )
    except Exception as exc:  # noqa: BLE001
        _PLAYWRIGHT_PROBE["ready"] = False
        _PLAYWRIGHT_PROBE["reason"] = f"Playwright unavailable: {type(exc).__name__}"
    _PLAYWRIGHT_PROBE["checked"] = True
    return bool(_PLAYWRIGHT_PROBE["ready"]), _PLAYWRIGHT_PROBE["reason"]


def run_browser_analysis(
    url: str,
    *,
    project_id: str | None = None,
    analysis_id: str | None = None,
) -> dict[str, Any]:
    """Render a public URL in headless Chromium at desktop/tablet/mobile.

    Enforces SSRF protection via request interception, captures overflow,
    console errors, failed network requests, computed colors/fonts, and
    optional viewport PNG screenshots. Returns an honest ``skipped`` result
    when Playwright or Chromium is unavailable.
    """
    ready, reason = _probe_playwright()
    if not ready:
        return {
            "status": "skipped",
            "skip_reason": reason or "Playwright/Chromium unavailable.",
            "rendered_html": "",
            "responsive": [],
            "layout": [],
            "console_errors": [],
            "failed_requests": [],
            "computed_colors": [],
            "computed_fonts": [],
        }
    if not is_safe_url(url):
        return {
            "status": "skipped",
            "skip_reason": "URL blocked by SSRF policy before browser launch.",
            "rendered_html": "",
            "responsive": [],
            "layout": [],
            "console_errors": [],
            "failed_requests": [],
            "computed_colors": [],
            "computed_fonts": [],
        }

    from playwright.sync_api import sync_playwright

    screenshot_dir: Path | None = None
    if project_id and analysis_id:
        safe_dir = (ANALYSIS_SCREENSHOT_DIR / project_id / analysis_id).resolve(strict=False)
        base_dir = ANALYSIS_SCREENSHOT_DIR.resolve(strict=False)
        if safe_dir.is_relative_to(base_dir) and safe_dir != base_dir:
            safe_dir.mkdir(parents=True, exist_ok=True)
            screenshot_dir = safe_dir

    console_errors: list[str] = []
    failed_requests: list[str] = []
    responsive_entries: list[dict[str, Any]] = []
    layout_entries: list[dict[str, Any]] = []
    computed_colors: list[tuple[str, str]] = []
    computed_fonts: list[str] = []
    rendered_html = ""

    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            try:
                context = browser.new_context(viewport={"width": 1440, "height": 900})

                def _ssrf_guard(route: Any) -> None:
                    req_url = route.request.url
                    if req_url.startswith(("data:", "blob:", "about:")):
                        route.continue_()
                        return
                    if not is_safe_url(req_url):
                        route.abort()
                        return
                    route.continue_()

                context.route("**/*", _ssrf_guard)
                page = context.new_page()
                page.on(
                    "console",
                    lambda msg: console_errors.append(f"{msg.type}: {msg.text}"[:240])
                    if msg.type == "error" and len(console_errors) < MAX_BROWSER_ERRORS
                    else None,
                )
                page.on(
                    "pageerror",
                    lambda err: console_errors.append(f"pageerror: {err}"[:240])
                    if len(console_errors) < MAX_BROWSER_ERRORS
                    else None,
                )
                page.on(
                    "response",
                    lambda resp: failed_requests.append(f"{resp.status} {resp.url}"[:240])
                    if resp.status >= 400 and len(failed_requests) < MAX_BROWSER_ERRORS
                    else None,
                )

                page.goto(url, wait_until="domcontentloaded", timeout=BROWSER_TIMEOUT_MS)
                try:
                    page.wait_for_load_state("networkidle", timeout=8000)
                except Exception:  # noqa: BLE001 - hydration may keep polling
                    pass
                page.wait_for_timeout(500)

                # Extract computed colors, fonts, loaded font faces, and typography hierarchy on desktop viewport.
                computed = page.evaluate(
                    """() => {
                        const colors = [];
                        const fonts = new Set();
                        const fontSizes = new Set();
                        const fontWeights = new Set();
                        const lineHeights = new Set();
                        const letterSpacings = new Set();
                        const hierarchy = [];
                        const sampleSelectors = [
                            ['body', 'body'],
                            ['h1', 'heading'],
                            ['h2', 'heading'],
                            ['h3', 'heading'],
                            ['h4', 'heading'],
                            ['p', 'body'],
                            ['a', 'label'],
                            ['button', 'button'],
                            ['label', 'label'],
                            ['header', 'other'],
                            ['nav', 'other'],
                            ['main', 'other'],
                        ];
                        for (const [sel, cat] of sampleSelectors) {
                            const el = document.querySelector(sel);
                            if (!el) continue;
                            const s = getComputedStyle(el);
                            if (s.color) colors.push([s.color, 'color']);
                            if (s.backgroundColor) {
                                colors.push([s.backgroundColor, sel === 'button' ? 'cta-background' : 'background-color']);
                            }
                            if (s.borderTopColor && s.borderTopWidth !== '0px') {
                                colors.push([s.borderTopColor, 'border-color']);
                            }
                            let primaryFont = null;
                            if (s.fontFamily) {
                                const first = s.fontFamily.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
                                if (first) {
                                    fonts.add(first);
                                    primaryFont = first;
                                }
                            }
                            const fsPx = parseFloat(s.fontSize);
                            if (!Number.isNaN(fsPx) && fsPx > 0) fontSizes.add(Math.round(fsPx * 100) / 100);
                            const fwNum = parseInt(s.fontWeight, 10);
                            if (!Number.isNaN(fwNum)) fontWeights.add(fwNum);
                            const lhPx = parseFloat(s.lineHeight);
                            if (!Number.isNaN(lhPx) && lhPx > 0) lineHeights.add(Math.round(lhPx * 100) / 100);
                            if (s.letterSpacing) letterSpacings.add(s.letterSpacing.toLowerCase());
                            if (cat !== 'other') {
                                hierarchy.push({
                                    category: cat,
                                    selector: sel,
                                    font_family: primaryFont,
                                    font_size_px: !Number.isNaN(fsPx) ? Math.round(fsPx * 100) / 100 : null,
                                    font_weight: !Number.isNaN(fwNum) ? fwNum : null,
                                    line_height: s.lineHeight || null,
                                    letter_spacing: s.letterSpacing || null,
                                    provenance: 'observed',
                                    source: 'playwright-computed',
                                });
                            }
                        }
                        const loadedFaces = [];
                        try {
                            for (const face of document.fonts) {
                                if (face.status === 'loaded') {
                                    loadedFaces.push({
                                        family: String(face.family || '').replace(/^['"]|['"]$/g, ''),
                                        status: face.status,
                                        weight: String(face.weight || ''),
                                        style: String(face.style || ''),
                                    });
                                }
                            }
                        } catch (_) {}
                        return {
                            colors: colors.slice(0, 36),
                            fonts: Array.from(fonts).slice(0, 12),
                            loadedFaces: loadedFaces.slice(0, 20),
                            computedTypography: {
                                font_sizes_px: Array.from(fontSizes).sort((a, b) => a - b),
                                font_weights: Array.from(fontWeights).sort((a, b) => a - b),
                                line_heights_px: Array.from(lineHeights).sort((a, b) => a - b),
                                letter_spacings: Array.from(letterSpacings).slice(0, 10),
                                hierarchy: hierarchy,
                            },
                        };
                    }"""
                )
                computed_colors = [(str(c[0]), str(c[1])) for c in computed.get("colors", [])]
                computed_fonts = [str(f) for f in computed.get("fonts", [])]
                loaded_font_faces = list(computed.get("loadedFaces", []))
                computed_typography = dict(computed.get("computedTypography", {}))
                try:
                    rendered_html = page.content()[:MAX_RESPONSE_BYTES]
                except Exception:  # noqa: BLE001 - rendered DOM is best-effort
                    rendered_html = ""

                for label, width, height in BROWSER_VIEWPORTS:
                    page.set_viewport_size({"width": width, "height": height})
                    page.wait_for_timeout(200)
                    metrics = page.evaluate(
                        """() => {
                            const nav = document.querySelector('nav, header a');
                            let navVisible = false;
                            if (nav) {
                                const r = nav.getBoundingClientRect();
                                const st = getComputedStyle(nav);
                                navVisible = r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
                            }
                            const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).filter((h) => {
                                const r = h.getBoundingClientRect();
                                return r.width > 0 && r.height > 0;
                            }).length;
                            const mainEl = document.querySelector('main, [role="main"], .container-xl') || document.body;
                            const contentWidth = mainEl ? Math.round(mainEl.getBoundingClientRect().width) : Math.round(window.innerWidth);
                            const spacingSet = new Set();
                            for (const sec of Array.from(document.querySelectorAll('section, article, main > div')).slice(0, 16)) {
                                const st = getComputedStyle(sec);
                                for (const prop of ['marginBottom', 'paddingTop', 'paddingBottom', 'rowGap', 'gap']) {
                                    const v = parseFloat(st[prop]);
                                    if (!Number.isNaN(v) && v > 0 && v <= 200) spacingSet.add(Math.round(v));
                                }
                            }
                            const gridColsSet = new Set();
                            for (const el of Array.from(document.querySelectorAll('*')).slice(0, 250)) {
                                const st = getComputedStyle(el);
                                if (st.display === 'grid' && st.gridTemplateColumns && st.gridTemplateColumns !== 'none') {
                                    const cols = st.gridTemplateColumns.trim().split(/\\s+/).length;
                                    if (cols > 0 && cols <= 12) gridColsSet.add(cols);
                                }
                            }
                            const h1 = document.querySelector('h1');
                            const body = document.body;
                            const h1St = h1 ? getComputedStyle(h1) : null;
                            const bSt = body ? getComputedStyle(body) : null;
                            const typoSummary = {
                                heading_font_size_px: h1St ? Math.round(parseFloat(h1St.fontSize) * 100) / 100 : null,
                                heading_line_height_px: h1St && !Number.isNaN(parseFloat(h1St.lineHeight)) ? Math.round(parseFloat(h1St.lineHeight) * 100) / 100 : null,
                                body_font_size_px: bSt ? Math.round(parseFloat(bSt.fontSize) * 100) / 100 : null,
                                body_line_height_px: bSt && !Number.isNaN(parseFloat(bSt.lineHeight)) ? Math.round(parseFloat(bSt.lineHeight) * 100) / 100 : null,
                            };
                            return {
                                scrollWidth: Math.round(document.documentElement.scrollWidth),
                                scrollHeight: Math.round(document.documentElement.scrollHeight),
                                innerWidth: Math.round(window.innerWidth),
                                innerHeight: Math.round(window.innerHeight),
                                navVisible,
                                headings,
                                contentWidth,
                                spacings: Array.from(spacingSet).sort((a, b) => a - b).slice(0, 12),
                                gridColumns: Array.from(gridColsSet).sort((a, b) => a - b),
                                typoSummary,
                            };
                        }"""
                    )
                    overflow = metrics["scrollWidth"] > metrics["innerWidth"] + 1
                    shot_url: str | None = None
                    if screenshot_dir is not None:
                        shot_path = screenshot_dir / f"{label}.png"
                        page.screenshot(path=str(shot_path), full_page=False)
                        shot_url = (
                            f"/api/v1/projects/{project_id}/analyses/"
                            f"{analysis_id}/screenshots/{label}"
                        )

                    responsive_entries.append(
                        {
                            "viewport": _observed(
                                {"width_px": width, "height_px": height}, _METHOD_PLAYWRIGHT
                            ),
                            "navigation_visible": _observed(
                                bool(metrics["navVisible"]), _METHOD_PLAYWRIGHT
                            ),
                            "horizontal_overflow": _observed(overflow, _METHOD_PLAYWRIGHT),
                            "visible_heading_count": _observed(
                                int(metrics["headings"]), _METHOD_PLAYWRIGHT
                            ),
                            "viewport_label": label,
                            "screenshot_url": shot_url,
                            "document_width_px": int(metrics["scrollWidth"]),
                            "document_height_px": int(metrics["scrollHeight"]),
                            "content_width_px": int(metrics["contentWidth"]),
                            "section_spacings_px": [float(s) for s in metrics.get("spacings", [])],
                            "grid_columns": [int(c) for c in metrics.get("gridColumns", [])],
                            "typography_summary": metrics.get("typoSummary"),
                            "console_error_count": len(console_errors),
                            "failed_request_count": len(failed_requests),
                            "status": "verified",
                            "skip_reason": None,
                        }
                    )
                    layout_entries.append(
                        {
                            "viewport": _observed(
                                {"width_px": width, "height_px": height}, _METHOD_PLAYWRIGHT
                            ),
                            "document_size": _observed(
                                {
                                    "width_px": int(metrics["scrollWidth"]),
                                    "height_px": int(metrics["scrollHeight"]),
                                },
                                _METHOD_PLAYWRIGHT,
                            ),
                            "horizontal_overflow": _observed(overflow, _METHOD_PLAYWRIGHT),
                            "spacing_px": _observed(
                                [float(s) for s in metrics.get("spacings", [])],
                                _METHOD_PLAYWRIGHT,
                            ),
                        }
                    )
            finally:
                browser.close()
    except Exception as exc:  # noqa: BLE001
        logger.warning("Browser analysis skipped for %s: %s", url, exc)
        return {
            "status": "skipped",
            "skip_reason": f"Browser analysis could not complete: {type(exc).__name__}: {exc}"[:400],
            "rendered_html": "",
            "responsive": [],
            "layout": [],
            "console_errors": console_errors,
            "failed_requests": failed_requests,
            "computed_colors": [],
            "computed_fonts": [],
            "loaded_font_faces": [],
            "computed_typography": {},
        }

    return {
        "status": "verified",
        "skip_reason": None,
        "rendered_html": rendered_html,
        "responsive": responsive_entries,
        "layout": layout_entries,
        "console_errors": console_errors,
        "failed_requests": failed_requests,
        "computed_colors": computed_colors,
        "computed_fonts": computed_fonts,
        "loaded_font_faces": loaded_font_faces,
        "computed_typography": computed_typography,
    }


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


class WebsiteAnalyzer:
    """Fetches a URL safely and returns a validated analysis payload."""

    @staticmethod
    async def analyze_url(
        url: str,
        *,
        project_id: str | None = None,
        analysis_id: str | None = None,
        enable_browser: bool = True,
        verify_assets: bool = True,
        max_verified_assets: int = MAX_VERIFIED_ASSETS,
    ) -> dict[str, Any]:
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
            if response is None:  # pragma: no cover
                raise ValueError("The request could not be executed.")

            if response.status_code == 429:
                raise ValueError(
                    "Rate limited by target host (HTTP 429). Wait and retry later; "
                    "no paid API or token is required."
                )
            if response.status_code == 403 and "github.com" in str(response.url).lower():
                raise ValueError(
                    "GitHub denied anonymous access (HTTP 403, possibly rate-limited). "
                    "Try again later or use a different public URL."
                )
            if response.status_code == 404:
                raise ValueError(
                    f"Resource not found (HTTP 404) at {response.url}."
                )
            response.raise_for_status()
            final_url = str(response.url)
            body = response.content[:MAX_RESPONSE_BYTES].decode(
                "utf-8", errors="replace"
            )
            external_css, links_found, sheets_fetched = await _fetch_external_css(
                client, body, final_url
            )
            css_error = (
                f"{links_found} stylesheet link(s) found but none could be fetched."
                if links_found and not sheets_fetched
                else None
            )

            asset_verification: dict[str, dict[str, Any]] | None = None
            if verify_assets:
                preview_parser = WebsiteParser(base_url=final_url)
                preview_parser.feed(body)
                preview_parser.close()
                preview_parser.finalize()
                css_combined = (
                    _extract_css_blocks(body)
                    + " "
                    + _extract_inline_styles(body)
                    + " "
                    + external_css
                )
                for bg_url in _extract_css_background_assets(css_combined):
                    preview_parser._register_asset(bg_url, source_type="css_background")  # noqa: SLF001
                prioritized_assets = sorted(
                    preview_parser.assets,
                    key=lambda a: (a.get("priority_rank") if a.get("priority_rank") is not None else 2),
                )
                asset_urls = [a["normalized_url"] for a in prioritized_assets]
                asset_verification = await verify_asset_urls(
                    client, asset_urls, max_verified_assets=max_verified_assets
                )

        browser_result: dict[str, Any] | None = None
        if enable_browser:
            browser_result = await asyncio.to_thread(
                run_browser_analysis,
                final_url,
                project_id=project_id,
                analysis_id=analysis_id,
            )

        logger.info(
            "Analyzed %s (status=%s, browser=%s, css_sheets=%d/%d)",
            final_url,
            response.status_code,
            browser_result.get("status") if browser_result else "disabled",
            sheets_fetched,
            links_found,
        )

        return build_analysis_payload(
            requested_url=url,
            final_url=final_url,
            status_code=response.status_code,
            html=body,
            external_css=external_css,
            external_css_error=css_error,
            asset_verification=asset_verification,
            browser_result=browser_result,
            max_verified_assets=max_verified_assets,
        )
