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
    """npm.cmd/npx.cmd on Windows resolve explicitly and run via `cmd.exe /d /c`."""
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner, "_resolve_windows_cmd_exe", lambda: r"C:\Windows\System32\cmd.exe"
    )
    mapping = {
        "npm.cmd": r"C:\Program Files\nodejs\npm.cmd",
        "npx.cmd": r"C:\Program Files\nodejs\npx.cmd",
    }
    monkeypatch.setattr(qa_runner.shutil, "which", lambda name: mapping.get(name))

    assert qa_runner._spawn_command(["npm", "install", "--no-audit", "--no-fund"]) == [
        r"C:\Windows\System32\cmd.exe",
        "/d",
        "/c",
        r"C:\Program Files\nodejs\npm.cmd",
        "install",
        "--no-audit",
        "--no-fund",
    ]
    assert qa_runner._spawn_command(["npx", "tsc", "--noEmit"]) == [
        r"C:\Windows\System32\cmd.exe",
        "/d",
        "/c",
        r"C:\Program Files\nodejs\npx.cmd",
        "tsc",
        "--noEmit",
    ]


def test_spawn_command_prefers_cmd_over_extensionless_windows_script(monkeypatch):
    """Node.js installs extensionless `npm` beside `npm.cmd`; pick `npm.cmd`."""
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner, "_resolve_windows_cmd_exe", lambda: r"C:\Windows\System32\cmd.exe"
    )
    mapping = {
        "npm": r"C:\Program Files\nodejs\npm",
        "npm.cmd": r"C:\Program Files\nodejs\npm.cmd",
    }
    monkeypatch.setattr(qa_runner.shutil, "which", lambda name: mapping.get(name))

    assert qa_runner._spawn_command(["npm", "install"]) == [
        r"C:\Windows\System32\cmd.exe",
        "/d",
        "/c",
        r"C:\Program Files\nodejs\npm.cmd",
        "install",
    ]


def test_resolve_node_executable_rejects_extensionless_on_windows(monkeypatch):
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\Program Files\nodejs\npm" if name == "npm" else None,
    )
    monkeypatch.setattr(qa_runner, "_windows_node_fallback_paths", lambda tool: [])

    assert qa_runner._resolve_node_executable("npm") is None


def test_resolve_node_executable_windows_fallback_program_files(monkeypatch, tmp_path):
    """Fallback finds npm.cmd in %ProgramFiles%\\nodejs when PATH lacks it."""
    from app.services import qa_runner

    nodejs_dir = tmp_path / "nodejs"
    nodejs_dir.mkdir()
    npm_cmd = nodejs_dir / "npm.cmd"
    npm_cmd.write_text("@echo off\n", encoding="utf-8")

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(qa_runner.shutil, "which", lambda name: None)
    monkeypatch.setenv("ProgramFiles", str(tmp_path))
    monkeypatch.delenv("ProgramFiles(x86)", raising=False)
    monkeypatch.delenv("LocalAppData", raising=False)
    monkeypatch.delenv("NVM_SYMLINK", raising=False)

    assert qa_runner._resolve_node_executable("npm") == str(npm_cmd)


def test_spawn_command_windows_program_files_x86_path(monkeypatch):
    """Parentheses inside a quoted Program Files (x86) shim path are valid."""
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner, "_resolve_windows_cmd_exe", lambda: r"C:\Windows\System32\cmd.exe"
    )
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\Program Files (x86)\nodejs\npm.cmd"
        if name == "npm.cmd"
        else None,
    )
    assert qa_runner._spawn_command(["npm", "install"]) == [
        r"C:\Windows\System32\cmd.exe",
        "/d",
        "/c",
        r"C:\Program Files (x86)\nodejs\npm.cmd",
        "install",
    ]


def test_spawn_command_windows_rejects_cmd_metacharacters(monkeypatch):
    import pytest
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\Program Files\nodejs\npm.cmd" if name == "npm.cmd" else None,
    )
    for bad_arg in (
        "install&calc",
        "install|whoami",
        "foo^bar",
        "%COMSPEC%",
        "foo>out",
        'foo"bar',
        "foo\nbar",
        "$(evil)",
        "has space last",
    ):
        with pytest.raises(ValueError):
            qa_runner._spawn_command(["npm", "install", bad_arg])


def test_spawn_command_posix_passthrough(monkeypatch):
    from app.services import qa_runner

    monkeypatch.setattr(qa_runner.shutil, "which", lambda name: "/usr/bin/npm")
    for platform in ("linux", "darwin"):
        monkeypatch.setattr(qa_runner.sys, "platform", platform)
        assert qa_runner._spawn_command(["npm", "install"]) == [
            "npm",
            "install",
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
        "python",
        "--version",
    ]


def test_spawn_command_empty_args_unwrap_safe():
    from app.services import qa_runner

    assert qa_runner._spawn_command([]) == []


def test_run_command_windows_mocked_subprocess(monkeypatch, tmp_path):
    """Verify safe subprocess kwargs, resolved npm.cmd, and PATH injection."""
    import json
    import subprocess
    from app.services import code_generator, qa_runner

    monkeypatch.setattr(code_generator, "GENERATED_ROOT", tmp_path)
    project_dir = tmp_path / "proj-win"
    project_dir.mkdir()
    (project_dir / "package.json").write_text(
        json.dumps({"name": "gen-app", "dependencies": {"react": "^18.0.0"}}),
        encoding="utf-8",
    )

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setenv("PATH", r"C:\Windows\System32")
    monkeypatch.setattr(
        qa_runner, "_resolve_windows_cmd_exe", lambda: r"C:\Windows\System32\cmd.exe"
    )
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\Program Files\nodejs\npm.cmd" if name == "npm.cmd" else None,
    )

    captured = {}

    def fake_run(args, **kwargs):
        captured["args"] = args
        captured["kwargs"] = kwargs
        return subprocess.CompletedProcess(args, 0, stdout="added 42 packages\n", stderr="")

    monkeypatch.setattr(qa_runner.subprocess, "run", fake_run)

    ok, output = qa_runner._run_command(
        ["npm", "install", "--no-audit", "--no-fund"], project_dir, 300
    )
    assert ok is True
    assert "added 42 packages" in output
    assert captured["args"] == [
        r"C:\Windows\System32\cmd.exe",
        "/d",
        "/c",
        r"C:\Program Files\nodejs\npm.cmd",
        "install",
        "--no-audit",
        "--no-fund",
    ]
    kwargs = captured["kwargs"]
    assert kwargs["cwd"] == str(project_dir.resolve())
    assert kwargs["shell"] is False
    assert kwargs["capture_output"] is True
    assert kwargs["text"] is True
    assert kwargs["encoding"] == "utf-8"
    assert kwargs["errors"] == "replace"
    assert kwargs["timeout"] == 300
    assert kwargs["check"] is False
    assert kwargs["env"]["PATH"].startswith(r"C:\Program Files\nodejs;")


def test_run_command_posix_mocked_subprocess(monkeypatch, tmp_path):
    import json
    import subprocess
    from app.services import code_generator, qa_runner

    monkeypatch.setattr(code_generator, "GENERATED_ROOT", tmp_path)
    project_dir = tmp_path / "proj-posix"
    project_dir.mkdir()
    (project_dir / "package.json").write_text(
        json.dumps({"name": "gen-app", "dependencies": {"react": "^18.0.0"}}),
        encoding="utf-8",
    )

    monkeypatch.setattr(qa_runner.sys, "platform", "linux")
    monkeypatch.setattr(qa_runner.shutil, "which", lambda name: "/usr/bin/npm")

    captured = {}

    def fake_run(args, **kwargs):
        captured["args"] = args
        captured["kwargs"] = kwargs
        return subprocess.CompletedProcess(args, 0, stdout="ok", stderr="")

    monkeypatch.setattr(qa_runner.subprocess, "run", fake_run)

    ok, output = qa_runner._run_command(
        ["npm", "install", "--no-audit", "--no-fund"], project_dir, 120
    )
    assert ok is True
    assert output == "ok"
    assert captured["args"] == ["npm", "install", "--no-audit", "--no-fund"]
    assert captured["kwargs"]["shell"] is False
    assert captured["kwargs"]["timeout"] == 120
    assert captured["kwargs"]["env"] is None


def test_run_command_handles_timeout_and_oserror(monkeypatch, tmp_path):
    import json
    import subprocess
    from app.services import code_generator, qa_runner

    monkeypatch.setattr(code_generator, "GENERATED_ROOT", tmp_path)
    project_dir = tmp_path / "proj-err"
    project_dir.mkdir()
    (project_dir / "package.json").write_text(json.dumps({"name": "x"}), encoding="utf-8")

    monkeypatch.setattr(qa_runner.sys, "platform", "win32")
    monkeypatch.setattr(
        qa_runner, "_resolve_windows_cmd_exe", lambda: r"C:\Windows\System32\cmd.exe"
    )
    monkeypatch.setattr(
        qa_runner.shutil,
        "which",
        lambda name: r"C:\Program Files\nodejs\npm.cmd" if name == "npm.cmd" else None,
    )

    def raise_timeout(args, **kwargs):
        raise subprocess.TimeoutExpired(args, timeout=5, output=b"partial stdout")

    monkeypatch.setattr(qa_runner.subprocess, "run", raise_timeout)
    ok, msg = qa_runner._run_command(["npm", "install"], project_dir, 5)
    assert ok is False
    assert "timed out after 5s" in msg
    assert "partial stdout" in msg

    def raise_oserror(args, **kwargs):
        raise FileNotFoundError(2, "The system cannot find the file specified")

    monkeypatch.setattr(qa_runner.subprocess, "run", raise_oserror)
    ok, msg = qa_runner._run_command(["npm", "install"], project_dir, 5)
    assert ok is False
    assert "Could not run npm install" in msg
    assert r"C:\Program Files\nodejs\npm.cmd" in msg


def test_run_command_rejects_disallowed_executable(monkeypatch, tmp_path):
    from app.services import code_generator, qa_runner

    monkeypatch.setattr(code_generator, "GENERATED_ROOT", tmp_path)
    called = False

    def fail_if_called(*args, **kwargs):
        nonlocal called
        called = True
        raise AssertionError("subprocess.run must not be called")

    monkeypatch.setattr(qa_runner.subprocess, "run", fail_if_called)

    for bad_cmd in ([], ["powershell", "-Command", "whoami"], ["cmd", "/c", "dir"]):
        ok, msg = qa_runner._run_command(bad_cmd, tmp_path / "proj", 5)
        assert ok is False
        assert "disallowed" in msg.lower()
    assert called is False


def test_check_dependencies_blocks_protected_and_outside_dirs(monkeypatch):
    from pathlib import Path
    from app.services import code_generator, qa_runner

    called = False

    def fail_if_called(*args, **kwargs):
        nonlocal called
        called = True
        raise AssertionError("subprocess.run must not be called")

    monkeypatch.setattr(qa_runner.subprocess, "run", fail_if_called)

    repo_root = Path(__file__).resolve().parents[3]
    for target in (
        repo_root,
        repo_root / "apps" / "web",
        repo_root / "apps" / "api",
        code_generator.GENERATED_ROOT,
        code_generator.GENERATED_ROOT / ".." / ".." / ".." / "web",
    ):
        result = qa_runner._check_dependencies(target)
        assert result["status"] == "failed", (target, result)
        assert "validation failed" in result["message"].lower()
    assert called is False


def test_check_dependencies_validates_package_json(monkeypatch, tmp_path):
    from app.services import code_generator, qa_runner

    monkeypatch.setattr(code_generator, "GENERATED_ROOT", tmp_path)
    called = False

    def fail_if_called(*args, **kwargs):
        nonlocal called
        called = True
        raise AssertionError("subprocess.run must not be called")

    monkeypatch.setattr(qa_runner.subprocess, "run", fail_if_called)

    # Missing directory
    assert qa_runner._check_dependencies(tmp_path / "missing")["status"] == "failed"

    # Missing package.json
    no_pkg = tmp_path / "no-pkg"
    no_pkg.mkdir()
    res = qa_runner._check_dependencies(no_pkg)
    assert res["status"] == "failed"
    assert "package.json is missing" in (res["details"] or "")

    # Invalid JSON
    bad_json = tmp_path / "bad-json"
    bad_json.mkdir()
    (bad_json / "package.json").write_text("{not json", encoding="utf-8")
    assert qa_runner._check_dependencies(bad_json)["status"] == "failed"

    # Non-object JSON
    list_json = tmp_path / "list-json"
    list_json.mkdir()
    (list_json / "package.json").write_text("[]", encoding="utf-8")
    assert qa_runner._check_dependencies(list_json)["status"] == "failed"

    # Invalid dependencies section
    bad_deps = tmp_path / "bad-deps"
    bad_deps.mkdir()
    (bad_deps / "package.json").write_text('{"dependencies": []}', encoding="utf-8")
    assert qa_runner._check_dependencies(bad_deps)["status"] == "failed"

    # Symlink package.json escaping project dir (when OS permits symlinks)
    outside = tmp_path / "outside.json"
    outside.write_text('{"name": "escape"}', encoding="utf-8")
    escape_dir = tmp_path / "escape"
    escape_dir.mkdir()
    try:
        (escape_dir / "package.json").symlink_to(outside)
    except OSError:
        pass
    else:
        res = qa_runner._check_dependencies(escape_dir)
        assert res["status"] == "failed"
        assert "outside generated project directory" in (res["details"] or "")

    assert called is False


def test_check_dependencies_skips_when_npm_missing_and_checks_dir(monkeypatch, tmp_path):
    import json
    from app.services import code_generator, qa_runner

    monkeypatch.setattr(code_generator, "GENERATED_ROOT", tmp_path)
    proj = tmp_path / "valid-proj"
    proj.mkdir()
    (proj / "package.json").write_text(
        json.dumps({"name": "valid-proj", "dependencies": {}}),
        encoding="utf-8",
    )

    monkeypatch.setattr(qa_runner, "_resolve_node_executable", lambda tool: None)
    assert qa_runner._check_dependencies(proj)["status"] == "skipped"

    monkeypatch.setattr(qa_runner, "_resolve_node_executable", lambda tool: "/usr/bin/npm")
    # Regular file named node_modules must NOT count as installed dependencies.
    (proj / "node_modules").write_text("not a dir", encoding="utf-8")
    monkeypatch.setattr(qa_runner, "_run_command", lambda *a, **kw: (False, "ran"))
    res = qa_runner._check_dependencies(proj)
    assert res["status"] == "failed"
    assert res["details"] == "ran"

    # Real node_modules directory passes without re-running npm install.
    (proj / "node_modules").unlink()
    (proj / "node_modules").mkdir()
    res = qa_runner._check_dependencies(proj)
    assert res["status"] == "passed"
    assert "already present" in res["message"]

