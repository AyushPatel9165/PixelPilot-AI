"""Real-layout capture: rendered website -> layout.json -> React + Figma + visual score."""

from __future__ import annotations

import base64
import hashlib
import io
import json
import shutil
from pathlib import Path
from typing import Any

from app.services.url_security import is_safe_url

LAYOUT_ROOT = Path(__file__).resolve().parents[2] / "data" / "layouts"
VIEWPORTS = (("desktop", 1440), ("tablet", 768), ("mobile", 390))
MAX_NODES = 2500
MAX_ASSET_BYTES = 3_000_000
VIRTUAL = "http://pp.local/"

CAPTURE_JS = r"""
(maxNodes) => {
  const SKIP = new Set(['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','META','LINK','HEAD','IFRAME','BR']);
  const PROPS = ['display','position','top','left','right','bottom','z-index','box-sizing','float',
    'width','height','min-height','max-width','margin-top','margin-right','margin-bottom','margin-left',
    'padding-top','padding-right','padding-bottom','padding-left','flex-direction','flex-wrap','flex-grow',
    'flex-shrink','flex-basis','justify-content','align-items','align-self','row-gap','column-gap',
    'grid-template-columns','grid-column','grid-row','color','background-color','background-image',
    'background-size','background-position','background-repeat','border-top','border-right','border-bottom',
    'border-left','border-radius','box-shadow','opacity','overflow','visibility','font-family','font-size',
    'font-weight','font-style','line-height','letter-spacing','text-align','text-transform',
    'text-decoration-line','white-space','object-fit','list-style-type','transform','vertical-align'];
  let count = 0, truncated = false;
  const walk = (el) => {
    if (count >= maxNodes) { truncated = true; return null; }
    if (!el.dataset.ppId) el.dataset.ppId = 'n' + (el.ownerDocument.__pp = (el.ownerDocument.__pp || 0) + 1);
    count++;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(), style = {};
    for (const p of PROPS) style[p] = cs.getPropertyValue(p);
    const node = { id: el.dataset.ppId, tag: el.tagName.toLowerCase(), style,
      box: [r.x + scrollX, r.y + scrollY, r.width, r.height], attrs: {}, children: [] };
    for (const a of ['href','alt','type','placeholder','value','aria-label'])
      if (el.hasAttribute(a)) node.attrs[a] = el.getAttribute(a);
    if (node.tag === 'img') node.src = el.currentSrc || el.src;
    if (node.tag === 'svg') {
      const clone = el.cloneNode(true), from = [el, ...el.querySelectorAll('*')], to = [clone, ...clone.querySelectorAll('*')];
      from.forEach((f, i) => { const s = getComputedStyle(f);
        for (const p of ['fill','stroke','stroke-width']) to[i].setAttribute(p, s.getPropertyValue(p)); });
      clone.setAttribute('width', r.width); clone.setAttribute('height', r.height);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      node.svg = clone.outerHTML.slice(0, 100000);
      return node;
    }
    for (const c of el.childNodes) {
      if (c.nodeType === 3) {
        const raw = c.textContent.replace(/\s+/g, ' ');
        if (!raw.trim()) { if (raw && node.children.length) node.children.push({ text: ' ' }); continue; }
        const range = document.createRange(); range.selectNodeContents(c);
        const b = range.getBoundingClientRect();
        node.children.push({ text: raw, box: [b.x + scrollX, b.y + scrollY, b.width, b.height],
          lines: range.getClientRects().length });
      } else if (c.nodeType === 1 && !SKIP.has(c.tagName.toUpperCase())) {
        const child = walk(c); if (child) node.children.push(child);
      }
    }
    return node;
  };
  const tree = walk(document.body);
  return { tree, truncated, title: document.title,
    pageBackground: getComputedStyle(document.documentElement).backgroundColor,
    height: document.documentElement.scrollHeight, text: document.body.innerText };
}
"""


def _guard(route: Any) -> None:
    url = route.request.url
    if url.startswith(("data:", "blob:", "about:")) or is_safe_url(url):
        route.continue_()
    else:
        route.abort()


def _settle(page: Any) -> None:
    page.wait_for_timeout(600)
    page.evaluate(
        "async () => { for (let y = 0; y < Math.min(document.body.scrollHeight, 20000); y += 700) {"
        " scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); }"
    )
    page.wait_for_timeout(400)


def _walk(node: dict[str, Any]):
    yield node
    for child in node.get("children", []):
        if "tag" in child:
            yield from _walk(child)


def _to_png(body: bytes) -> bytes | None:
    from PIL import Image

    try:
        image = Image.open(io.BytesIO(body))
        image.thumbnail((2000, 2000))
        out = io.BytesIO()
        image.convert("RGBA").save(out, "PNG")
        return out.getvalue()
    except Exception:  # noqa: BLE001 - unsupported formats are reported, not faked
        return None


def _background_url(value: str) -> str | None:
    if 'url("' not in value:
        return None
    return value.split('url("', 1)[1].split('")', 1)[0]


def capture(url: str, project_id: str, *, html: str | None = None) -> dict[str, Any]:
    """Capture a page at three widths. ``html`` is for offline tests only."""
    from playwright.sync_api import sync_playwright

    if html is None and not is_safe_url(url):
        raise ValueError("URL blocked by SSRF policy.")
    out = LAYOUT_ROOT / project_id
    shutil.rmtree(out, ignore_errors=True)
    (out / "assets").mkdir(parents=True)
    views: dict[str, Any] = {}
    assets: dict[str, dict[str, str]] = {}
    warnings: list[str] = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            context = browser.new_context(viewport={"width": 1440, "height": 900})
            context.route("**/*", _guard)
            page = context.new_page()
            if html is None:
                page.goto(url, wait_until="domcontentloaded", timeout=30000)
                try:
                    page.wait_for_load_state("networkidle", timeout=8000)
                except Exception:  # noqa: BLE001
                    warnings.append("Page never became network-idle; captured as rendered.")
            else:
                page.set_content(html, wait_until="load")
            for name, width in VIEWPORTS:
                page.set_viewport_size({"width": width, "height": 900})
                _settle(page)
                views[name] = page.evaluate(CAPTURE_JS, MAX_NODES)
                views[name]["width"] = width
                page.screenshot(path=str(out / f"source-{name}.png"), full_page=True)

            sources: set[str] = set()
            for view in views.values():
                for node in _walk(view["tree"]):
                    if node.get("src"):
                        sources.add(node["src"])
                    bg = _background_url(node["style"]["background-image"])
                    if bg:
                        sources.add(bg)
            for source in sorted(sources)[:120]:
                try:
                    if source.startswith("data:"):
                        head, data = source.split(",", 1)
                        mime = head[5:].split(";")[0]
                        body = base64.b64decode(data) if ";base64" in head else data.encode()
                    else:
                        if not is_safe_url(source):
                            raise ValueError("blocked")
                        response = context.request.get(source, timeout=10000, max_redirects=0)
                        if not response.ok:
                            raise ValueError(response.status)
                        mime = response.headers.get("content-type", "").split(";")[0]
                        body = response.body()
                    if len(body) > MAX_ASSET_BYTES:
                        raise ValueError("too large")
                    is_svg = "svg" in mime
                    if not is_svg:
                        body = _to_png(body)
                        if body is None:
                            raise ValueError("unsupported image")
                    name = hashlib.sha1(source.encode()).hexdigest()[:16] + (".svg" if is_svg else ".png")
                    (out / "assets" / name).write_bytes(body)
                    assets[source] = {"file": name, "kind": "svg" if is_svg else "png"}
                except Exception:  # noqa: BLE001
                    warnings.append(f"Image not captured: {source[:120]}")
        finally:
            browser.close()
    if any(v["truncated"] for v in views.values()):
        warnings.append(f"Page exceeded {MAX_NODES} elements; the rest was not captured.")
    warnings.append("Web fonts, video, canvas and animations are not reproduced.")
    layout = {"url": url, "views": views, "assets": assets, "warnings": warnings}
    (out / "layout.json").write_text(json.dumps(layout), encoding="utf-8")
    return layout


def record_error(project_id: str, message: str) -> None:
    out = LAYOUT_ROOT / project_id
    out.mkdir(parents=True, exist_ok=True)
    (out / "capture-error.txt").write_text(message[:250], encoding="utf-8")


def error(project_id: str) -> str | None:
    path = LAYOUT_ROOT / project_id / "capture-error.txt"
    return path.read_text(encoding="utf-8") if path.is_file() else None


def load(project_id: str) -> dict[str, Any] | None:
    path = LAYOUT_ROOT / project_id / "layout.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None


# ------------------------------------------------------------------ React code

_TAGS = {"div", "section", "header", "footer", "nav", "main", "article", "aside", "h1", "h2", "h3",
         "h4", "h5", "h6", "p", "span", "a", "ul", "ol", "li", "img", "button", "input", "textarea",
         "label", "strong", "em", "b", "i", "small", "figure", "figcaption", "blockquote"}
_VOID = {"img", "input"}


def _css_value(prop: str, value: str, layout: dict[str, Any]) -> str:
    if prop == "background-image":
        source = _background_url(value)
        if source:
            asset = layout["assets"].get(source)
            return f'url("/pp-assets/{asset["file"]}")' if asset else "none"
    return value.replace("<", "").replace("{", "").replace("}", "")


def _declarations(
    node: dict[str, Any], layout: dict[str, Any], view_width: float = 1440
) -> dict[str, str]:
    style = {k: _css_value(k, v, layout) for k, v in node["style"].items() if v != ""}
    width, height = node["box"][2], node["box"][3]
    if style.get("display") not in ("inline", "contents", "none"):
        # Full-bleed containers (within 8% of the captured viewport width)
        # become fluid so intermediate widths between the three captured
        # breakpoints still render edge-to-edge instead of leaving a gap.
        # Elements wider than the viewport keep their captured px width —
        # that overflow is part of the source rendering.
        fluid = (
            node["tag"] not in ("img", "svg", "input", "textarea")
            and 0 < width <= view_width
            and width >= 0.92 * view_width
        )
        style["width"] = "100%" if fluid else f"{width:.2f}px"
        if node["tag"] in ("img", "svg", "input", "textarea"):
            style["height"] = f"{height:.2f}px"
        else:
            style["height"] = "auto"
            style["min-height"] = f"{height:.2f}px"
        style["box-sizing"] = "border-box"
        style["max-width"] = "none"
    else:
        style.pop("width", None)
        style.pop("height", None)
    if node["tag"] == "body":
        for key in ("width", "min-height", "margin-left", "margin-right"):
            style.pop(key, None)
    return style


def write_react(root: Path, layout: dict[str, Any]) -> list[str]:
    """Overwrite App.tsx/index.css in the generated project with the captured layout."""
    views = layout["views"]
    view_widths = {name: float(w) for name, w in VIEWPORTS}
    styles: dict[str, dict[str, dict[str, str]]] = {}
    for name, view in views.items():
        per_node = {
            n["id"]: _declarations(n, layout, float(view.get("width") or view_widths[name]))
            for n in _walk(view["tree"])
        }
        # Pseudo-element rules ride along under "<id>::before" keys so the
        # same responsive delta machinery applies to them.
        for n in _walk(view["tree"]):
            for pe, pstyle in (n.get("pseudo") or {}).items():
                per_node[f"{n['id']}::{pe}"] = {
                    k: _css_value(k, v, layout) for k, v in pstyle.items() if v != ""
                }
        styles[name] = per_node
    seen = {n["id"] for n in _walk(views["desktop"]["tree"])} | {
        key for key in styles["desktop"] if "::" in key
    }

    def jsx(node: dict[str, Any], depth: int) -> str:
        pad = "  " * depth
        if "text" in node:
            return f"{pad}{{{json.dumps(node['text'])}}}"
        cls = f'className="pp-{node["id"]}"'
        if node["tag"] == "svg":
            data = base64.b64encode(node["svg"].encode()).decode()
            return f'{pad}<img {cls} alt="" src="data:image/svg+xml;base64,{data}" />'
        tag = node["tag"] if node["tag"] in _TAGS else "div"
        attrs = node["attrs"]
        extra = ""
        if tag == "a":
            href = attrs.get("href", "#")
            if href.lower().strip().startswith(("javascript:", "data:", "vbscript:")):
                href = "#"
            extra += f" href={{{json.dumps(href)}}}"
        if tag == "img":
            asset = layout["assets"].get(node.get("src", ""))
            if asset:
                extra += f' src="./pp-assets/{asset["file"]}"'
            extra += f" alt={{{json.dumps(attrs.get('alt', ''))}}}"
        if tag == "input":
            extra += f" type={{{json.dumps(attrs.get('type', 'text'))}}}"
            if "placeholder" in attrs:
                extra += f" placeholder={{{json.dumps(attrs['placeholder'])}}}"
            if "value" in attrs:
                extra += f" defaultValue={{{json.dumps(attrs['value'])}}}"
        if tag == "button":
            extra += ' type="button"'
        if tag == "textarea":
            return f"{pad}<textarea {cls} />"
        if tag in _VOID:
            return f"{pad}<{tag} {cls}{extra} />"
        inner = "\n".join(jsx(c, depth + 1) for c in node["children"])
        return f"{pad}<{tag} {cls}{extra}>\n{inner}\n{pad}</{tag}>"

    body = views["desktop"]["tree"]
    app = (
        "// Generated by PixelPilot AI from the captured website layout.\n"
        "export function Page1() {\n  return (\n"
        f'    <div className="pp-{body["id"]}">\n'
        + "\n".join(jsx(c, 3) for c in body["children"])
        + "\n    </div>\n  )\n}\n"
    )

    def block(name: str, base: dict[str, dict[str, str]] | None) -> str:
        rules = []
        for node_id, style in styles[name].items():
            if node_id not in seen:
                continue
            previous = base.get(node_id, {}) if base else {}
            delta = {k: v for k, v in style.items() if previous.get(k) != v}
            delta.update({k: "revert" for k in previous if k not in style})
            if delta:
                rules.append(f".pp-{node_id}{{" + ";".join(f"{k}:{v}" for k, v in delta.items()) + "}")
        if base:
            # A pseudo-element captured at a wider viewport but absent at
            # this one must be switched off explicitly.
            for node_id in base:
                if node_id not in styles[name] and node_id in seen and "::" in node_id:
                    rules.append(f".pp-{node_id}{{content:none}}")
        return "\n".join(rules)

    index = root / "src" / "index.css"
    existing = index.read_text(encoding="utf-8")
    page_bg = views["desktop"]["pageBackground"]
    css = (
        existing
        + "\n/* Captured layout */\n"
        + f"html{{background:{page_bg}}}\nbody{{margin:0}}\n"
        + block("desktop", None)
        + "\n@media (max-width:1100px){\n" + block("tablet", styles["desktop"]) + "\n}\n"
        + "@media (max-width:600px){\n" + block("mobile", styles["tablet"]) + "\n}\n"
    )
    index.write_text(css, encoding="utf-8")
    (root / "src" / "pages" / "Page1.tsx").write_text(app, encoding="utf-8")
    (root / "src" / "App.tsx").write_text(
        "import { Page1 } from './pages/Page1'\n\n"
        "export default function App() {\n  return <Page1 />\n}\n", encoding="utf-8")
    target = root / "public" / "pp-assets"
    target.mkdir(parents=True, exist_ok=True)
    written = []
    for asset in layout["assets"].values():
        shutil.copy(LAYOUT_ROOT / root.name / "assets" / asset["file"], target / asset["file"])
        written.append(f"public/pp-assets/{asset['file']}")
    return written


# ---------------------------------------------------------------- Figma payload

_FIGMA_STYLE_KEYS = (
    "display", "flex-direction", "flex-wrap", "justify-content", "align-items",
    "align-content", "row-gap", "column-gap",
    "padding-top", "padding-right", "padding-bottom", "padding-left",
)


def _px_or_none(value: Any) -> float | None:
    try:
        return float(str(value).strip().rstrip("px"))
    except (TypeError, ValueError):
        return None


def figma_layout(project_id: str) -> dict[str, Any] | None:
    layout = load(project_id)
    if layout is None:
        return None
    images = {}
    for source, asset in layout["assets"].items():
        data = (LAYOUT_ROOT / project_id / "assets" / asset["file"]).read_bytes()
        images[source] = {"kind": asset["kind"],
                          "data": data.decode("utf-8", "replace") if asset["kind"] == "svg"
                          else base64.b64encode(data).decode()}

    def convert(node: dict[str, Any], origin: tuple[float, float]) -> dict[str, Any] | None:
        style = node["style"]
        x, y, w, h = node["box"]
        if style["display"] == "none" or style["visibility"] == "hidden" or style["opacity"] == "0":
            return None
        tag = node["tag"]
        tag_lower = tag.lower()
        if tag_lower == "header":
            layer_name = "Header"
        elif tag_lower == "nav":
            layer_name = "Nav"
        elif tag_lower == "footer":
            layer_name = "Footer"
        elif tag_lower == "button":
            layer_name = "Button"
        elif tag_lower in ("article", "section") or "card" in node["attrs"].get("class", "").lower() or "hero" in node["attrs"].get("class", "").lower():
            if "hero" in node["attrs"].get("class", "").lower() or "hero" in node.get("id", "").lower():
                layer_name = "Hero"
            else:
                layer_name = "Card"
        else:
            layer_name = node["attrs"].get("aria-label") or tag.capitalize()
        item: dict[str, Any] = {
            "type": "FRAME", "tag": node["tag"], "name": layer_name[:60],
            "x": x - origin[0], "y": y - origin[1], "w": w, "h": h,
            "fill": style["background-color"], "radius": style["border-radius"],
            "border": style["border-top"], "opacity": float(style["opacity"] or 1),
            # Flex/padding subset the plugin needs to apply Auto Layout where
            # the captured source itself uses flexbox.
            "style": {
                k: style[k] for k in _FIGMA_STYLE_KEYS if style.get(k) not in (None, "")
            },
        }
        if node["tag"] == "svg":
            item["svg"] = node["svg"]
        source = node.get("src") or _background_url(style["background-image"])
        if source in images:
            item["image"] = images[source]
        children = []
        for child in node["children"]:
            if "tag" in child:
                converted = convert(child, (x, y))
                if converted:
                    children.append(converted)
            elif child.get("box") and child["text"].strip():
                cx, cy, cw, ch = child["box"]
                text = child["text"].strip()
                if style["text-transform"] == "uppercase":
                    text = text.upper()
                children.append({
                    "type": "TEXT", "name": text[:40], "text": text,
                    "x": cx - x, "y": cy - y, "w": cw, "h": ch, "lines": child["lines"],
                    "color": style["color"], "family": style["font-family"],
                    "size": float(style["font-size"].rstrip("px") or 16),
                    "weight": int(float(style["font-weight"] or 400)),
                    "align": style["text-align"],
                    "lineHeight": _px_or_none(style["line-height"]),
                    "letterSpacing": _px_or_none(style["letter-spacing"]),
                })
        if node["tag"] == "input":
            hint = node["attrs"].get("placeholder") or node["attrs"].get("value")
            if hint:
                children.append({"type": "TEXT", "name": hint[:40], "text": hint, "x": 8, "y": max((h - 20) / 2, 0),
                                 "w": max(w - 16, 1), "h": 20, "lines": 1, "color": style["color"],
                                 "family": style["font-family"],
                                 "size": float(style["font-size"].rstrip("px")), "weight": 400, "align": "left"})
        item["children"] = children
        return item

    frames = []
    for name, view in layout["views"].items():
        root = convert(view["tree"], (0, 0))
        frames.append({"name": name.title(), "width": view["width"], "height": view["height"],
                       "background": view["pageBackground"], "root": root})
    return {"frames": frames}


# ------------------------------------------------------------- visual matching

def visual_score(project_id: str, dist: Path) -> dict[str, Any]:
    """Screenshot the built app and compare it with the source, per width."""
    from PIL import Image, ImageChops, ImageFilter
    from playwright.sync_api import sync_playwright

    layout = load(project_id)
    out = LAYOUT_ROOT / project_id
    base = dist.resolve()

    def serve(route: Any) -> None:
        url = route.request.url
        if url.startswith("data:"):
            route.continue_()
            return
        if not url.startswith(VIRTUAL):
            route.abort()
            return
        relative = url[len(VIRTUAL):].split("?")[0].split("#")[0] or "index.html"
        path = (base / relative).resolve()
        if path.is_relative_to(base) and path.is_file():
            route.fulfill(path=str(path))
        else:
            route.fulfill(status=404, body="")

    scores: dict[str, Any] = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            context = browser.new_context()
            context.route("**/*", serve)
            page = context.new_page()
            for name, width in VIEWPORTS:
                page.set_viewport_size({"width": width, "height": 900})
                page.goto(VIRTUAL + "index.html", wait_until="load")
                _settle(page)
                page.screenshot(path=str(out / f"generated-{name}.png"), full_page=True)
                source = Image.open(out / f"source-{name}.png").convert("RGB")
                made = Image.open(out / f"generated-{name}.png").convert("RGB")
                size = (max(source.width, made.width), max(source.height, made.height))
                canvases = []
                for image in (source, made):
                    canvas = Image.new("RGB", size, (255, 0, 255))
                    canvas.paste(image, (0, 0))
                    canvases.append(canvas.resize((size[0] // 2, size[1] // 2)).filter(ImageFilter.GaussianBlur(1)))
                diff = ImageChops.difference(*canvases).convert("L")
                diff.save(out / f"diff-{name}.png")
                # Score only non-background pixels, so blank space cannot inflate it.
                backdrop = Image.new("RGB", canvases[0].size, canvases[0].getpixel((0, 0)))
                content = ImageChops.lighter(
                    ImageChops.difference(canvases[0], backdrop).convert("L"),
                    ImageChops.difference(canvases[1], backdrop).convert("L"),
                ).point(lambda v: 255 if v > 12 else 0)
                bad = ImageChops.multiply(diff.point(lambda v: 255 if v > 32 else 0), content)
                total = content.histogram()[255] or 1
                words = [w for w in layout["views"][name]["text"].lower().split()]
                have = set(page.inner_text("body").lower().split())
                scores[name] = {
                    "similarity": round(100 * (1 - bad.histogram()[255] / total), 1),
                    "text_coverage": round(100 * sum(w in have for w in words) / max(len(words), 1), 1),
                }
        finally:
            browser.close()
    (out / "visual-report.json").write_text(json.dumps(scores, indent=2), encoding="utf-8")
    return scores
