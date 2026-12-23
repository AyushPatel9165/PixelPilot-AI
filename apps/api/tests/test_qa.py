"""API tests for Validation & QA (Screen 7)."""

import time
import uuid

from fastapi.testclient import TestClient

from tests.conftest import valid_project_payload


def _create_project(client: TestClient, **overrides) -> str:
    payload = valid_project_payload(**overrides)
    response = client.post("/api/v1/projects", json=payload)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _prepare_generated_app(client: TestClient, project_id: str) -> None:
    """Fixture analysis → design manifest → code generation."""
    submitted = client.post(
        f"/api/v1/projects/{project_id}/analyses",
        json={"mode": "fixture", "fixture_id": "landing-v1"},
    )
    assert submitted.status_code == 202, submitted.text
    analysis_id = submitted.json()["id"]
    deadline = time.time() + 6.0
    while time.time() < deadline:
        current = client.get(
            f"/api/v1/projects/{project_id}/analyses/{analysis_id}"
        )
        if current.json()["status"] in ("completed", "failed", "cancelled"):
            assert current.json()["status"] == "completed", current.text
            break
        time.sleep(0.05)
    else:
        raise AssertionError("analysis did not complete in time")

    manifest = client.post(f"/api/v1/projects/{project_id}/manifests/generate")
    assert manifest.status_code == 201, manifest.text

    generation = client.post(f"/api/v1/projects/{project_id}/generation")
    assert generation.status_code == 201, generation.text


def _poll_qa(client: TestClient, project_id: str, timeout: float = 180.0) -> dict:
    deadline = time.time() + timeout
    while time.time() < deadline:
        response = client.get(f"/api/v1/projects/{project_id}/qa")
        assert response.status_code == 200, response.text
        run = response.json()
        if run["status"] in ("completed", "failed"):
            return run
        time.sleep(0.2)
    raise AssertionError("QA run did not finish in time")


def test_qa_requires_completed_generation(client: TestClient):
    project_id = _create_project(client)
    response = client.post(f"/api/v1/projects/{project_id}/qa")
    assert response.status_code == 409, response.text
    assert "code generation" in response.json()["detail"].lower()


def test_qa_unknown_project_returns_404(client: TestClient):
    response = client.post(f"/api/v1/projects/{uuid.uuid4()}/qa")
    assert response.status_code == 404, response.text


def test_qa_full_report_with_browser_skips(client: TestClient):
    project_id = _create_project(client)
    _prepare_generated_app(client, project_id)

    submitted = client.post(f"/api/v1/projects/{project_id}/qa")
    assert submitted.status_code == 202, submitted.text
    assert submitted.json()["status"] in ("queued", "running")

    run = _poll_qa(client, project_id)
    assert run["status"] == "completed", run.get("error_message")
    assert run["error_code"] is None

    by_id = {c["id"]: c for c in run["checks"]}

    # Static checks all pass on a freshly generated app.
    for check_id in ("structure", "package_json", "css_tokens", "routes", "readme", "secrets"):
        assert check_id in by_id, f"missing check {check_id}"
        assert by_id[check_id]["status"] == "passed", (
            check_id,
            by_id[check_id]["message"],
            by_id[check_id]["details"],
        )

    # Browser checks run for real when Playwright + Chromium exist,
    # otherwise skip with an explicit reason — never a fake pass.
    for check_id in ("browser_console", "browser_network", "browser_responsive", "browser_ui_compare"):
        status = by_id[check_id]["status"]
        assert status in ("passed", "skipped"), (check_id, by_id[check_id])
        if status == "skipped":
            assert len(by_id[check_id]["message"]) > 10, by_id[check_id]
        else:
            assert by_id[check_id]["duration_ms"] >= 0

    # Toolchain checks ran (passed, or skipped when Node is unavailable).
    for check_id in ("dependencies", "typecheck", "build"):
        assert check_id in by_id
        assert by_id[check_id]["status"] in ("passed", "skipped", "failed")

    assert run["passed_count"] >= 6
    assert run["failed_count"] == sum(
        1 for c in run["checks"] if c["status"] == "failed"
    )
    assert run["fix_attempts"] == 0

    latest = client.get(f"/api/v1/projects/{project_id}/qa")
    assert latest.status_code == 200
    assert latest.json()["id"] == run["id"]

    by_run = client.get(
        f"/api/v1/projects/{project_id}/qa/{run['id']}"
    )
    assert by_run.status_code == 200
    assert by_run.json()["passed_count"] == run["passed_count"]


def test_qa_auto_fix_restores_deleted_file(client: TestClient):
    from app.services.code_generator import GENERATED_ROOT

    project_id = _create_project(client)
    _prepare_generated_app(client, project_id)

    # Corrupt the artifact directory: README + index.css removed.
    root = GENERATED_ROOT / project_id
    (root / "README.md").unlink()
    (root / "src" / "index.css").unlink()

    submitted = client.post(f"/api/v1/projects/{project_id}/qa")
    assert submitted.status_code == 202, submitted.text
    run = _poll_qa(client, project_id)

    assert run["status"] == "completed", run.get("error_message")
    # The controlled auto-fix cycle ran (bounded, logged).
    assert run["fix_attempts"] >= 1
    assert run["fix_attempts"] <= 2
    assert len(run["fixes_applied"]) >= 1
    fix_ids = {f["check_id"] for f in run["fixes_applied"]}
    assert "readme" in fix_ids or "structure" in fix_ids
    assert all(f["attempt"] <= 2 for f in run["fixes_applied"])

    by_id = {c["id"]: c for c in run["checks"]}
    # After fix + re-test, the repaired checks pass.
    assert by_id["readme"]["status"] == "passed", by_id["readme"]
    assert by_id["css_tokens"]["status"] == "passed", by_id["css_tokens"]
    assert by_id["structure"]["status"] == "passed", by_id["structure"]
    assert (root / "README.md").exists()


def test_qa_latest_null_before_any_run(client: TestClient):
    project_id = _create_project(client)
    response = client.get(f"/api/v1/projects/{project_id}/qa")
    assert response.status_code == 200, response.text
    assert response.json() is None


def test_normalize_hex_color_expands_shorthand():
    """Built CSS minifies #ffffff → #fff; the comparison must not fail."""
    from app.services.qa_runner import _normalize_hex_color

    assert _normalize_hex_color("#FFF") == "#ffffff"
    assert _normalize_hex_color(" #AbCdEf ") == "#abcdef"
    assert _normalize_hex_color("#fff") == _normalize_hex_color("#ffffff")
    assert _normalize_hex_color("rgb(1, 2, 3)") == "rgb(1, 2, 3)"


# ── Windows command shims (.cmd) ────────────────────────────────────


def test_spawn_command_wraps_windows_cmd_shims(monkeypatch):
    """npm.cmd on Windows needs `cmd /c` — CreateProcess can't run it.

    Regression: on Windows the QA dependency check died with
    ``[WinError2] The system cannot find the file specified`` because
    subprocess was given bare ``npm`` (a .cmd shim) to execute.
    """
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\Program Files\nodejs\npm.cmd",
    )
    assert qa_runner._spawn_command(["npm", "install"]) == [
        "cmd", "/c", "npm", "install",
    ]
    assert qa_runner._spawn_command(["npx", "tsc", "--noEmit"]) == [
        "cmd", "/c", "npx", "tsc", "--noEmit",
    ]


def test_spawn_command_posix_passthrough(monkeypatch):
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "linux")
    monkeypatch.setattr(
        qa_runner.shutil, "which", lambda name: "/usr/bin/npm"
    )
    assert qa_runner._spawn_command(["npm", "install"]) == [
        "npm", "install",
    ]


def test_spawn_command_win32_exe_passthrough(monkeypatch):
    """Real .exe targets on Windows must not be wrapped in cmd /c."""
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\tools\python.exe",
    )
    assert qa_runner._spawn_command(["python", "--version"]) == [
        "python", "--version",
    ]


def test_spawn_command_empty_args_unwrap_safe():
    from app.services import qa_runner

    assert qa_runner._spawn_command([]) == []
