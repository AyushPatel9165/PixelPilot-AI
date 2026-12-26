"""Real-UI Playwright tests (opt-in).

These drive the actual web UI in a real Chromium browser: the AI Agent
page with a website name, the New Project page, every project page, and
the export downloads. They are skipped unless explicitly enabled, because
they need the API + web servers running and a Playwright Chromium binary:

    # terminal 1: start the API   (apps/api, venv activated)
    #   uvicorn --factory app.main:create_app --host 0.0.0.0 --port 8000
    # terminal 2: start the web   (apps/web)
    #   npm run dev
    # terminal 3: install browser once, then run:
    python -m playwright install chromium
    PIXELPILOT_E2E_UI=1 python -m pytest tests/test_ui_playwright.py -q

On Windows PowerShell set the flag first:  $env:PIXELPILOT_E2E_UI="1"

``PIXELPILOT_WEB_URL`` / ``PIXELPILOT_API_URL`` override the defaults
(http://127.0.0.1:5173 and http://127.0.0.1:8000/api/v1).
"""

import json
import os
import re
import time
import urllib.request

import pytest

WEB_URL = os.environ.get("PIXELPILOT_WEB_URL", "http://127.0.0.1:5173")
API_URL = os.environ.get("PIXELPILOT_API_URL", "http://127.0.0.1:8000/api/v1")


def _require_e2e_enabled() -> None:
    if os.environ.get("PIXELPILOT_E2E_UI") != "1":
        pytest.skip(
            "Real-UI tests are opt-in: set PIXELPILOT_E2E_UI=1 with the API "
            "and web servers running (see module docstring)."
        )


@pytest.fixture(scope="module")
def browser():
    _require_e2e_enabled()
    sync_api = pytest.importorskip(
        "playwright.sync_api", reason="Playwright is not installed in this environment."
    )
    playwright = sync_api.sync_playwright().start()
    try:
        try:
            browser_obj = playwright.chromium.launch()
        except Exception as exc:  # missing binary etc. — honest skip, not a fake pass
            first_line = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
            pytest.skip(
                f"Playwright Chromium is unavailable ({first_line}); "
                "install it with: python -m playwright install chromium"
            )
        yield browser_obj
        browser_obj.close()
    finally:
        playwright.stop()


@pytest.fixture()
def ui(browser):
    """A page plus collectors for console errors, page errors and failed requests."""
    errors: dict[str, list[str]] = {"console": [], "page": [], "request": []}
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()

    def _console(msg) -> None:
        if msg.type == "error" and "favicon" not in msg.text.lower():
            errors["console"].append(msg.text)

    def _page_error(exc) -> None:
        errors["page"].append(str(exc))

    def _request_failed(request) -> None:
        if "favicon" not in request.url:
            errors["request"].append(f"{request.method} {request.url} {request.failure}")

    page.on("console", _console)
    page.on("pageerror", _page_error)
    page.on("requestfailed", _request_failed)
    yield page, errors
    context.close()


def _assert_no_page_errors(errors: dict[str, list[str]]) -> None:
    assert errors["page"] == [], f"Uncaught page errors: {errors['page']}"
    assert errors["request"] == [], f"Failed requests: {errors['request']}"


def _create_completed_project_via_api() -> str:
    """Run the agent by name through the API (the same call the UI makes)."""
    payload = json.dumps({"reference": "github"}).encode()
    request = urllib.request.Request(
        f"{API_URL}/agents/run",
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        project_id = json.loads(response.read())["project_id"]

    deadline = time.time() + 300
    while time.time() < deadline:
        with urllib.request.urlopen(
            f"{API_URL}/projects/{project_id}/pipeline", timeout=60
        ) as response:
            pipeline = json.loads(response.read())
        if pipeline.get("status") in ("completed", "failed"):
            return project_id
        time.sleep(5)
    raise AssertionError(f"Pipeline for {project_id} did not finish within 300s")


def test_agent_page_name_run_shows_resolved_url_and_delivery_report(ui) -> None:
    sync_api = pytest.importorskip("playwright.sync_api")
    expect = sync_api.expect
    page, errors = ui

    page.goto(f"{WEB_URL}/agent")
    page.get_by_label(re.compile(r"website name or reference url", re.I)).fill("github")
    page.get_by_role("button", name=re.compile(r"run agent", re.I)).click()

    # The run resolves the name, executes every stage, and ends with the
    # delivery report (passed, or FAILED with reasons — never silent).
    expect(page.get_by_text(re.compile(r"Resolved website:")).first).to_be_visible(
        timeout=240_000
    )
    expect(page.get_by_text(re.compile(r"Delivery (passed|FAILED)")).first).to_be_visible(
        timeout=240_000
    )
    _assert_no_page_errors(errors)


def test_new_project_page_starts_pipeline(ui) -> None:
    sync_api = pytest.importorskip("playwright.sync_api")
    expect = sync_api.expect
    page, errors = ui

    page.goto(f"{WEB_URL}/projects/new")
    page.get_by_placeholder("e.g. Northstar Finance").fill("Playwright UI Check")
    page.get_by_placeholder("https://example.com").fill("https://github.com")
    page.get_by_role("button", name=re.compile(r"start generation", re.I)).click()

    page.wait_for_url(re.compile(r"/projects/[0-9a-f-]{36}(?!/new)"), timeout=60_000)
    expect(page.get_by_text("Playwright UI Check").first).to_be_visible(timeout=60_000)
    _assert_no_page_errors(errors)


def test_every_project_page_renders_and_export_downloads(ui) -> None:
    page, errors = ui
    project_id = _create_completed_project_via_api()

    subroutes = [
        "",
        "analysis",
        "design-system",
        "figma",
        "code",
        "qa",
        "preview",
        "activity",
        "export",
    ]
    for subroute in subroutes:
        suffix = f"/{subroute}" if subroute else ""
        response = page.goto(f"{WEB_URL}/projects/{project_id}{suffix}")
        assert response is not None and response.ok, f"Route {suffix or '/'} did not load"
        body_text = page.locator("body").inner_text(timeout=30_000)
        assert len(body_text.strip()) > 50, f"Route {suffix or '/'} rendered empty"

    _assert_no_page_errors(errors)

    # Downloads: the export page's source.zip must really download.
    page.goto(f"{WEB_URL}/projects/{project_id}/export")
    with page.expect_download(timeout=60_000) as download_info:
        page.get_by_role(
            "link", name=re.compile(r"Download source\.zip", re.I)
        ).click()
    download = download_info.value
    assert download.suggested_filename == "source.zip"
    downloaded_path = download.path()
    assert downloaded_path is not None and os.path.getsize(downloaded_path) > 0
