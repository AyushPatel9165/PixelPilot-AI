"""Unit tests for the captured-layout -> React/Figma generators.

``capture()`` and ``visual_score()`` need a real browser; everything they
feed into — ``write_react`` and ``figma_layout`` — is pure, so it is tested
here with synthetic three-viewport captures shaped exactly like the real
``layout.json`` files.
"""

import json
from pathlib import Path

import pytest

from app.services import layout_engine

_PROPS = {
    "display": "block",
    "position": "static",
    "top": "auto",
    "left": "auto",
    "right": "auto",
    "bottom": "auto",
    "z-index": "auto",
    "box-sizing": "border-box",
    "float": "none",
    "width": "auto",
    "height": "auto",
    "min-height": "0px",
    "max-width": "none",
    "margin-top": "0px",
    "margin-right": "0px",
    "margin-bottom": "0px",
    "margin-left": "0px",
    "padding-top": "0px",
    "padding-right": "0px",
    "padding-bottom": "0px",
    "padding-left": "0px",
    "flex-direction": "row",
    "flex-wrap": "nowrap",
    "flex-grow": "0",
    "flex-shrink": "1",
    "flex-basis": "auto",
    "justify-content": "normal",
    "align-items": "normal",
    "align-self": "auto",
    "row-gap": "normal",
    "column-gap": "normal",
    "grid-template-columns": "none",
    "grid-column": "auto",
    "grid-row": "auto",
    "color": "rgb(17, 24, 39)",
    "background-color": "rgba(0, 0, 0, 0)",
    "background-image": "none",
    "background-size": "auto",
    "background-position": "0% 0%",
    "background-repeat": "repeat",
    "border-top": "0px none rgb(17, 24, 39)",
    "border-right": "0px none rgb(17, 24, 39)",
    "border-bottom": "0px none rgb(17, 24, 39)",
    "border-left": "0px none rgb(17, 24, 39)",
    "border-radius": "0px",
    "box-shadow": "none",
    "opacity": "1",
    "overflow": "visible",
    "visibility": "visible",
    "font-family": "Arial, sans-serif",
    "font-size": "16px",
    "font-weight": "400",
    "font-style": "normal",
    "line-height": "normal",
    "letter-spacing": "normal",
    "text-align": "left",
    "text-transform": "none",
    "text-decoration-line": "none",
    "white-space": "normal",
    "object-fit": "fill",
    "list-style-type": "disc",
    "transform": "none",
    "vertical-align": "baseline",
}


def _node(node_id, tag, box, children=None, style=None, pseudo=None, attrs=None, src=None):
    node = {
        "id": node_id,
        "tag": tag,
        "style": {**_PROPS, **(style or {})},
        "box": list(box),
        "attrs": attrs or {},
        "children": children or [],
        "pseudo": pseudo or {},
    }
    if src:
        node["src"] = src
    return node


def _text(text, box):
    return {"text": text, "box": list(box), "lines": 1}


def _layout() -> dict:
    """Three-viewport synthetic capture.

    n2 header is full-bleed at every width; n4 hero is a fixed-width
    container; n6 paragraph carries a ::before bullet; n7 is a burger
    button hidden on desktop and shown on mobile; n8 is a captured image.
    """

    def tree(header_w, hero_w, burger_display, burger_w, bullet_color):
        return _node(
            "n1", "body", [0, 0, header_w, 900],
            children=[
                _node("n2", "header", [0, 0, header_w, 64],
                      style={"background-color": "rgb(255, 255, 255)"}),
                _node(
                    "n3", "main", [0, 64, header_w, 836],
                    children=[
                        _node(
                            "n4", "section", [(header_w - hero_w) / 2, 64, hero_w, 300],
                            attrs={"class": "hero"},
                            children=[
                                _node("n5", "h1", [0, 64, hero_w, 48],
                                      style={"font-size": "40px"},
                                      children=[_text("Build something great", [0, 64, 320, 48])]),
                                _node(
                                    "n6", "p", [0, 120, hero_w, 24],
                                    pseudo={"before": {
                                        "content": '"\\2022"',
                                        "color": bullet_color,
                                        "display": "inline",
                                    }},
                                    children=[_text("Ships fast", [0, 120, 90, 24])],
                                ),
                                _node("n7", "button", [header_w - burger_w - 16, 16, burger_w, 32],
                                      style={"display": burger_display},
                                      children=[_text("Menu", [0, 16, 40, 32])]),
                                _node("n8", "img", [0, 160, 200, 120],
                                      src="https://example.com/a.png", attrs={"alt": "A"}),
                            ],
                        )
                    ],
                ),
            ],
        )

    views = {
        "desktop": {"tree": tree(1440, 1200, "none", 44, "rgb(255, 0, 0)"),
                    "width": 1440, "height": 2000, "pageBackground": "rgb(255, 255, 255)",
                    "text": "Build something great Ships fast Menu"},
        "tablet": {"tree": tree(768, 700, "none", 44, "rgb(255, 0, 0)"),
                   "width": 768, "height": 2400, "pageBackground": "rgb(255, 255, 255)",
                   "text": "Build something great Ships fast Menu"},
        "mobile": {"tree": tree(390, 350, "flex", 44, "rgb(0, 128, 0)"),
                   "width": 390, "height": 3000, "pageBackground": "rgb(255, 255, 255)",
                   "text": "Build something great Ships fast Menu"},
    }
    return {
        "url": "https://example.com",
        "views": views,
        "assets": {"https://example.com/a.png": {"file": "abc123.png", "kind": "png"}},
        "warnings": [],
    }


@pytest.fixture()
def generated(tmp_path, monkeypatch):
    """A generated-project root plus a layout store rooted in tmp_path."""
    layout_root = tmp_path / "data"
    assets_dir = layout_root / "proj1" / "assets"
    assets_dir.mkdir(parents=True)
    (assets_dir / "abc123.png").write_bytes(b"fake-png-bytes")
    monkeypatch.setattr(layout_engine, "LAYOUT_ROOT", layout_root)

    root = tmp_path / "gen" / "proj1"
    (root / "src" / "pages").mkdir(parents=True)
    (root / "src" / "index.css").write_text("/* template */\n", encoding="utf-8")
    return root


def _css(root: Path) -> str:
    return (root / "src" / "index.css").read_text(encoding="utf-8")


def test_write_react_emits_responsive_blocks_and_fluid_full_bleed(generated):
    layout_engine.write_react(generated, _layout())
    css = _css(generated)

    assert "@media (max-width:1100px)" in css
    assert "@media (max-width:600px)" in css

    base = css.split("@media (max-width:1100px)")[0]
    # Full-bleed header (1440px at a 1440 viewport) becomes fluid...
    assert ".pp-n2{" in base and "width:100%" in base
    assert "1440.00px" not in base
    # ...while the fixed-width hero keeps its captured px width on desktop.
    assert "width:1200.00px" in base

    tablet_block = css.split("@media (max-width:1100px)")[1].split("@media (max-width:600px)")[0]
    assert "width:700.00px" in tablet_block  # hero captured at 768

    mobile_block = css.split("@media (max-width:600px)")[1]
    assert "width:350.00px" in mobile_block  # hero captured at 390


def test_write_react_pseudo_element_rules_and_mobile_delta(generated):
    layout_engine.write_react(generated, _layout())
    css = _css(generated)

    base = css.split("@media (max-width:1100px)")[0]
    assert '.pp-n6::before{' in base
    assert 'content:"\\2022"' in base
    assert "color:rgb(255, 0, 0)" in base

    mobile_block = css.split("@media (max-width:600px)")[1]
    assert ".pp-n6::before{" in mobile_block
    assert "color:rgb(0, 128, 0)" in mobile_block


def test_write_react_mobile_only_element_is_display_toggled(generated):
    layout_engine.write_react(generated, _layout())
    css = _css(generated)

    base = css.split("@media (max-width:1100px)")[0]
    assert ".pp-n7{" in base and "display:none" in base

    mobile_block = css.split("@media (max-width:600px)")[1]
    assert ".pp-n7{" in mobile_block and "display:flex" in mobile_block


def test_write_react_writes_app_page_and_copies_assets(generated):
    written = layout_engine.write_react(generated, _layout())

    page = (generated / "src" / "pages" / "Page1.tsx").read_text(encoding="utf-8")
    assert 'className="pp-n5"' in page
    assert '"Build something great"' in page
    assert 'src="./pp-assets/abc123.png"' in page

    app = (generated / "src" / "App.tsx").read_text(encoding="utf-8")
    assert "import { Page1 } from './pages/Page1'" in app

    assert (generated / "public" / "pp-assets" / "abc123.png").is_file()
    assert "public/pp-assets/abc123.png" in written


def test_declarations_fluid_only_within_viewport():
    layout = {"assets": {}}
    node = _node("x", "div", [0, 0, 1440, 100])
    assert layout_engine._declarations(node, layout, 1440)["width"] == "100%"

    overflowing = _node("x", "div", [0, 0, 1600, 100])
    assert layout_engine._declarations(overflowing, layout, 1440)["width"] == "1600.00px"

    narrow = _node("x", "div", [0, 0, 600, 100])
    assert layout_engine._declarations(narrow, layout, 1440)["width"] == "600.00px"

    image = _node("x", "img", [0, 0, 1440, 100])
    assert layout_engine._declarations(image, layout, 1440)["width"] == "1440.00px"


def test_figma_layout_carries_flex_style_and_text_metrics(tmp_path, monkeypatch):
    flex_style = {
        "display": "flex",
        "flex-direction": "column",
        "row-gap": "12px",
        "padding-top": "8px",
        "line-height": "48px",
        "letter-spacing": "0.5px",
        "font-size": "40px",
    }
    tree = _node(
        "n1", "body", [0, 0, 1440, 600],
        children=[
            _node(
                "n2", "section", [0, 0, 1440, 300], style=flex_style,
                children=[
                    _node("n3", "h1", [0, 0, 600, 48], style=flex_style,
                          children=[_text("Hello", [0, 0, 200, 48])]),
                ],
            )
        ],
    )
    layout = {
        "url": "https://example.com",
        "views": {
            "desktop": {
                "tree": tree, "width": 1440, "height": 600,
                "pageBackground": "rgb(255, 255, 255)", "text": "Hello",
            }
        },
        "assets": {},
        "warnings": [],
    }
    layout_root = tmp_path / "data"
    project_dir = layout_root / "proj1"
    project_dir.mkdir(parents=True)
    (project_dir / "layout.json").write_text(json.dumps(layout), encoding="utf-8")
    monkeypatch.setattr(layout_engine, "LAYOUT_ROOT", layout_root)

    payload = layout_engine.figma_layout("proj1")
    assert payload is not None
    section = payload["frames"][0]["root"]["children"][0]
    assert section["style"]["display"] == "flex"
    assert section["style"]["flex-direction"] == "column"
    assert section["style"]["row-gap"] == "12px"
    assert section["style"]["padding-top"] == "8px"

    text_child = section["children"][0]["children"][0]
    assert text_child["lineHeight"] == 48.0
    assert text_child["letterSpacing"] == 0.5


def test_figma_layout_names_fills_and_text(tmp_path, monkeypatch):
    layout_root = tmp_path / "data"
    project_dir = layout_root / "proj1"
    project_dir.mkdir(parents=True)
    (project_dir / "layout.json").write_text(json.dumps(_layout()), encoding="utf-8")
    monkeypatch.setattr(layout_engine, "LAYOUT_ROOT", layout_root)
    # figma_layout embeds asset bytes; point the image at a real tiny file.
    (project_dir / "assets").mkdir()
    (project_dir / "assets" / "abc123.png").write_bytes(b"fake-png-bytes")

    payload = layout_engine.figma_layout("proj1")
    assert payload is not None
    frames = {f["name"]: f for f in payload["frames"]}
    assert set(frames) == {"Desktop", "Tablet", "Mobile"}
    assert frames["Desktop"]["width"] == 1440

    root = frames["Desktop"]["root"]
    header = root["children"][0]
    assert header["name"] == "Header"
    assert header["fill"] == "rgb(255, 255, 255)"

    section = root["children"][1]["children"][0]
    assert section["name"] == "Hero"
    heading = section["children"][0]
    text_child = heading["children"][0]
    assert text_child["type"] == "TEXT"
    assert text_child["text"] == "Build something great"
    assert text_child["size"] == 40.0
    assert text_child["family"] == "Arial, sans-serif"
