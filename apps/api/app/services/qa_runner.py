"""Background QA execution for generated applications.

Implements Screen 7 (Validation & QA): structural, configuration, CSS token,
route, secret, dependency, type-check and build checks, plus skipped browser
checks that record *why* they were skipped (honest skip, never a fake pass).

Auto-fix is a controlled cycle: only registered deterministic fixes run, the
attempt count is capped at MAX_FIX_ATTEMPTS, and every attempt is recorded on
the run (fixes_applied) — unlimited loops are impossible by construction.
"""

from __future__ import annotations

import json
import ntpath
import os
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path
from typing import Any, Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import (
    GenerationRunNotFoundError,
    ProjectNotFoundError,
    QaConflictError,
    QaRequiresGenerationError,
)
from app.db.database import Database, utc_now
from app.models.generation import GenerationRun
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.qa import QARunRead
from app.services import code_generator
from app.services.design_manifest_service import get_latest_manifest

MAX_FIX_ATTEMPTS = 2
TIMEOUT_INSTALL_SECONDS = 300
TIMEOUT_TYPECHECK_SECONDS = 180
TIMEOUT_BUILD_SECONDS = 240

# Checks that browser automation would cover — skipped with an honest reason
# until a browser dependency is approved (never reported as passing).
BROWSER_CHECKS: list[tuple[str, str]] = [
    ("browser_console", "Browser console error detection"),
    ("browser_network", "Browser network request validation"),
    ("browser_responsive", "Responsive viewport smoke checks (1440/768/390)"),
    ("browser_ui_compare", "UI comparison against design reference"),
]

_SECRET_PATTERNS = [
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"ghp_[A-Za-z0-9]{36}"),
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"-----BEGIN (RSA |EC )?PRIVATE KEY-----"),
]

_ALLOWED_NODE_TOOLS: frozenset[str] = frozenset({"npm", "npx"})
_WINDOWS_SHIM_EXTENSIONS: tuple[str, ...] = (".cmd", ".bat")
_WINDOWS_EXEC_EXTENSIONS: tuple[str, ...] = (".cmd", ".bat", ".exe")
# Allow parentheses in resolved executable paths (e.g. "Program Files (x86)"),
# because list2cmdline wraps spaced paths in double quotes for cmd.exe.
_CMD_PATH_UNSAFE_RE = re.compile(r'["&|^<>%!\r\n\x00]')
_CMD_ARG_UNSAFE_RE = re.compile(r'["&|^<>%!\r\n\x00()]')

_REPO_ROOT = Path(__file__).resolve().parents[4]
_PROTECTED_DIRS: tuple[Path, ...] = (
    _REPO_ROOT.resolve(strict=False),
    (_REPO_ROOT / "apps" / "web").resolve(strict=False),
    (_REPO_ROOT / "apps" / "api").resolve(strict=False),
)


def _windows_node_fallback_paths(tool: str) -> list[Path]:
    """Standard Node.js installation locations on Windows."""
    bases: list[Path] = []
    for env_key, subpath in (
        ("ProgramFiles", "nodejs"),
        ("ProgramFiles(x86)", "nodejs"),
        ("LocalAppData", os.path.join("Programs", "nodejs")),
        ("NVM_SYMLINK", ""),
    ):
        value = os.environ.get(env_key, "").strip()
        if not value:
            continue
        bases.append(Path(value) / subpath if subpath else Path(value))

    candidates: list[Path] = []
    for base in bases:
        for ext in _WINDOWS_SHIM_EXTENSIONS:
            candidates.append(base / f"{tool}{ext}")
    return candidates


def _resolve_node_executable(tool: str) -> str | None:
    """Resolve ``npm`` or ``npx`` explicitly for the current platform.

    On Windows, Node.js installs both an extensionless POSIX shell script
    (``npm``) and a batch shim (``npm.cmd``). CreateProcessW cannot execute
    bare ``npm`` or the extensionless script — it raises
    ``[WinError 2] The system cannot find the file specified``. We prefer
    ``<tool>.cmd`` explicitly, then ``<tool>.bat``, then ``which(<tool>)``
    only when it resolves to ``.cmd``/``.bat``/``.exe``, and finally standard
    Windows Node.js install locations. On POSIX we retain normal ``which``.
    """
    if tool not in _ALLOWED_NODE_TOOLS:
        raise ValueError(f"Unsupported toolchain executable: {tool!r}")

    if sys.platform != "win32":
        return shutil.which(tool)

    for ext in _WINDOWS_SHIM_EXTENSIONS:
        candidate = shutil.which(f"{tool}{ext}")
        if candidate and candidate.lower().endswith(ext):
            return candidate

    candidate = shutil.which(tool)
    if candidate and candidate.lower().endswith(_WINDOWS_EXEC_EXTENSIONS):
        return candidate

    for path in _windows_node_fallback_paths(tool):
        if path.is_file():
            return str(path)

    return None


def _resolve_windows_cmd_exe() -> str:
    """Resolve cmd.exe safely on Windows without relying on bare ``cmd``."""
    comspec = os.environ.get("COMSPEC", "").strip()
    if (
        comspec
        and comspec.lower().endswith("cmd.exe")
        and not _CMD_PATH_UNSAFE_RE.search(comspec)
        and Path(comspec).is_file()
    ):
        return comspec
    resolved = shutil.which("cmd.exe")
    if resolved and resolved.lower().endswith("cmd.exe"):
        return resolved
    return "cmd.exe"


def _node_available() -> bool:
    """Return True when both npm and npx can be resolved on this host."""
    return (
        _resolve_node_executable("npm") is not None
        and _resolve_node_executable("npx") is not None
    )


NODE_AVAILABLE = _node_available()


def _validate_generated_project_dir(
    root: Path, *, require_package_json: bool = True
) -> tuple[Path | None, str | None]:
    """Ensure toolchain commands only ever execute inside a generated project.

    Prevents accidental ``npm install`` / ``npx`` execution in the repository
    root, ``apps/web``, ``apps/api``, ``GENERATED_ROOT`` itself, or any path
    escaping ``GENERATED_ROOT`` via ``..`` segments or symlinks.
    """
    resolved_root = root.resolve(strict=False)
    generated_root = code_generator.GENERATED_ROOT.resolve(strict=False)

    if resolved_root in _PROTECTED_DIRS:
        return (
            None,
            f"Refusing to run toolchain command in protected directory: {resolved_root}",
        )
    if resolved_root == generated_root or not resolved_root.is_relative_to(
        generated_root
    ):
        return (
            None,
            f"Target directory is outside generated projects root ({generated_root}): {resolved_root}",
        )
    if not resolved_root.exists() or not resolved_root.is_dir():
        return (
            None,
            f"Generated project directory does not exist or is not a directory: {resolved_root}",
        )

    if require_package_json:
        pkg_path = resolved_root / "package.json"
        if not pkg_path.exists() or not pkg_path.is_file():
            return None, f"package.json is missing in {resolved_root}"
        resolved_pkg = pkg_path.resolve(strict=False)
        if not resolved_pkg.is_relative_to(resolved_root):
            return (
                None,
                f"package.json resolves outside generated project directory: {resolved_pkg}",
            )
        try:
            data = json.loads(resolved_pkg.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            return None, f"package.json could not be read as valid JSON: {exc}"
        if not isinstance(data, dict):
            return None, "package.json must contain a JSON object"
        for section in ("dependencies", "devDependencies", "scripts"):
            if section in data and not isinstance(data[section], dict):
                return (
                    None,
                    f"package.json field '{section}' must be a JSON object",
                )

    return resolved_root, None


def _spawn_command(args: list[str]) -> list[str]:
    """Resolve Windows command shims before spawning with ``shell=False``.

    On Windows npm/npx are installed as ``.cmd``/``.bat`` shims, and
    CreateProcessW cannot execute bare ``npm`` directly — it fails with
    ``[WinError 2] The system cannot find the file specified`` even though
    ``shutil.which`` finds them via ``PATHEXT``. Resolve the shim path
    explicitly and invoke it via ``cmd.exe /d /c`` (``/d`` disables AutoRun
    registry commands) after rejecting shell metacharacters. POSIX and real
    ``.exe`` targets are returned unchanged.
    """
    if not args:
        return []
    if sys.platform != "win32":
        return list(args)

    executable = args[0]
    if executable in _ALLOWED_NODE_TOOLS:
        resolved = _resolve_node_executable(executable)
        if resolved is None:
            raise FileNotFoundError(
                f"Could not locate {executable}.cmd or {executable} executable on Windows"
            )
    else:
        resolved = shutil.which(executable)

    if resolved and resolved.lower().endswith(_WINDOWS_SHIM_EXTENSIONS):
        if _CMD_PATH_UNSAFE_RE.search(resolved):
            raise ValueError(
                f"Refusing to execute Windows shim path with unsafe characters: {resolved!r}"
            )
        for arg in args[1:]:
            if _CMD_ARG_UNSAFE_RE.search(arg):
                raise ValueError(
                    f"Refusing to pass unsafe argument to cmd.exe: {arg!r}"
                )
        # Guard against cmd.exe /c quote-stripping when both the shim path
        # and the final argument contain whitespace and get double-quoted.
        if (
            len(args) > 1
            and any(ch.isspace() for ch in resolved)
            and any(ch.isspace() for ch in args[-1])
        ):
            raise ValueError(
                f"Refusing ambiguous quoted final argument for cmd.exe: {args[-1]!r}"
            )
        return [_resolve_windows_cmd_exe(), "/d", "/c", resolved, *args[1:]]

    return list(args)


def _build_subprocess_env(spawn_args: list[str], tool: str) -> dict[str, str] | None:
    """Ensure the resolved Windows Node.js directory is on PATH if missing."""
    if sys.platform != "win32" or tool not in _ALLOWED_NODE_TOOLS:
        return None
    resolved = spawn_args[3] if len(spawn_args) >= 4 and spawn_args[1:3] == ["/d", "/c"] else _resolve_node_executable(tool)
    if not resolved:
        return None
    tool_dir = ntpath.dirname(resolved)
    if not tool_dir:
        return None
    current_path = os.environ.get("PATH", "")
    entries = [entry.strip().strip('"').lower() for entry in current_path.split(";") if entry.strip()]
    if tool_dir.rstrip("\\").lower() in {e.rstrip("\\") for e in entries}:
        return None
    env = os.environ.copy()
    env["PATH"] = f"{tool_dir};{current_path}" if current_path else tool_dir
    return env


def _format_output_tail(stdout: str | bytes | None, stderr: str | bytes | None) -> str:
    def _to_text(value: str | bytes | None) -> str:
        if value is None:
            return ""
        if isinstance(value, bytes):
            return value.decode("utf-8", errors="replace")
        return value

    output = (_to_text(stdout) + _to_text(stderr)).strip()
    if len(output) > 4000:
        return output[-4000:]
    return output


def _run_command(
    args: list[str], cwd: Path, timeout: int
) -> tuple[bool, str]:
    """Run an allowlisted toolchain subprocess safely, returning (ok, output)."""
    if not args or args[0] not in _ALLOWED_NODE_TOOLS:
        target = args[0] if args else "<empty>"
        return False, f"Refused disallowed command: {target}"

    resolved_cwd, dir_error = _validate_generated_project_dir(
        cwd, require_package_json=(args[0] == "npm")
    )
    if dir_error is not None or resolved_cwd is None:
        return False, dir_error or "Invalid generated project directory"

    spawn_args: list[str] = args
    try:
        spawn_args = _spawn_command(args)
        env = _build_subprocess_env(spawn_args, args[0])
        proc = subprocess.run(
            spawn_args,
            cwd=str(resolved_cwd),
            env=env,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            shell=False,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        tail = _format_output_tail(exc.stdout, exc.stderr)
        message = f"Command timed out after {timeout}s: {' '.join(args)}"
        return False, f"{message}\n{tail}".strip() if tail else message
    except ValueError as exc:
        return False, f"Refused unsafe command {' '.join(args)}: {exc}"
    except OSError as exc:
        resolved_note = (
            f" (resolved: {' '.join(spawn_args)})" if spawn_args != args else ""
        )
        return False, f"Could not run {' '.join(args)}{resolved_note}: {exc}"

    output = _format_output_tail(proc.stdout, proc.stderr)
    return proc.returncode == 0, output


def _check(
    check_id: str,
    name: str,
    status: str,
    message: str,
    started: float,
    details: str | None = None,
    suggestion: str | None = None,
) -> dict[str, Any]:
    import time

    return {
        "id": check_id,
        "name": name,
        "status": status,
        "message": message[:2000],
        "details": (details or None) and details[:4000],
        "suggestion": suggestion,
        "duration_ms": max(0, int((time.time() - started) * 1000)),
    }


# --------------------------------------------------------------------------- #
# Individual checks
# --------------------------------------------------------------------------- #

def _check_structure(root: Path, generation: GenerationRun) -> dict[str, Any]:
    import time

    started = time.time()
    expected = generation.files or []
    if not expected:
        expected = [
            "package.json",
            "index.html",
            "src/main.tsx",
            "src/App.tsx",
            "src/index.css",
        ]
    missing = [f for f in expected if not (root / f).exists()]
    if missing:
        return _check(
            "structure",
            "Required files present",
            "failed",
            f"{len(missing)} generated file(s) missing from disk",
            started,
            details="\n".join(missing[:50]),
            suggestion=(
                "Regenerate the application from the design manifest "
                "(QA auto-fix attempts this automatically)."
            ),
        )
    return _check(
        "structure",
        "Required files present",
        "passed",
        f"All {len(expected)} generated files are present",
        started,
    )


def _check_package_json(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    path = root / "package.json"
    if not path.exists():
        return _check(
            "package_json",
            "Package manifest valid",
            "failed",
            "package.json is missing",
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return _check(
            "package_json",
            "Package manifest valid",
            "failed",
            f"package.json is not valid JSON: {exc}",
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    problems: list[str] = []
    scripts = data.get("scripts") or {}
    for required in ("dev", "build"):
        if required not in scripts:
            problems.append(f"missing script: {required}")
    deps = data.get("dependencies") or {}
    for required in ("react", "react-dom"):
        if required not in deps:
            problems.append(f"missing dependency: {required}")
    if problems:
        return _check(
            "package_json",
            "Package manifest valid",
            "failed",
            "; ".join(problems),
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    return _check(
        "package_json",
        "Package manifest valid",
        "passed",
        "Scripts and runtime dependencies are present",
        started,
    )


def _check_css_tokens(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    css_path = root / "src" / "index.css"
    if not css_path.exists():
        return _check(
            "css_tokens",
            "Design tokens wired into CSS",
            "failed",
            "src/index.css is missing",
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    css = css_path.read_text(encoding="utf-8")
    required = ["--pp-color-background", "--pp-color-text", "--pp-color-brand"]
    missing = [token for token in required if token not in css]
    if missing:
        return _check(
            "css_tokens",
            "Design tokens wired into CSS",
            "failed",
            f"Missing CSS custom properties: {', '.join(missing)}",
            started,
            suggestion="Regenerate src/index.css from the design manifest (auto-fix).",
        )
    return _check(
        "css_tokens",
        "Design tokens wired into CSS",
        "passed",
        "Background, text and brand tokens are defined",
        started,
    )


def _check_routes(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    app_path = root / "src" / "App.tsx"
    if not app_path.exists():
        return _check(
            "routes",
            "Router references existing pages",
            "failed",
            "src/App.tsx is missing",
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    source = app_path.read_text(encoding="utf-8")
    imports = re.findall(r"from\s+'(\./pages/[^']+)'", source)
    if not imports:
        return _check(
            "routes",
            "Router references existing pages",
            "failed",
            "No page imports found in src/App.tsx",
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    missing = [
        imp for imp in imports if not (root / "src" / (imp.removeprefix("./") + ".tsx")).exists()
        and not (root / "src" / imp.removeprefix("./")).exists()
    ]
    if missing:
        return _check(
            "routes",
            "Router references existing pages",
            "failed",
            f"{len(missing)} imported page module(s) not found",
            started,
            details="\n".join(missing),
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    return _check(
        "routes",
        "Router references existing pages",
        "passed",
        f"All {len(imports)} page imports resolve to files on disk",
        started,
    )


def _check_readme(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    path = root / "README.md"
    if not path.exists():
        return _check(
            "readme",
            "README with instructions and disclosures",
            "failed",
            "README.md is missing",
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    text = path.read_text(encoding="utf-8")
    problems = []
    if "npm run build" not in text:
        problems.append("build instructions missing")
    if "Fallback disclosure" not in text:
        problems.append("fallback disclosure section missing")
    if problems:
        return _check(
            "readme",
            "README with instructions and disclosures",
            "failed",
            "; ".join(problems),
            started,
            suggestion="Regenerate the application (QA auto-fix can restore it).",
        )
    return _check(
        "readme",
        "README with instructions and disclosures",
        "passed",
        "Run instructions and fallback disclosure are present",
        started,
    )


def _check_secrets(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    hits: list[str] = []
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        if "node_modules" in path.parts or "dist" in path.parts:
            continue
        if path.suffix not in {".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".html", ".css", ""}:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for pattern in _SECRET_PATTERNS:
            if pattern.search(text):
                hits.append(f"{path.relative_to(root)}: {pattern.pattern}")
    if hits:
        return _check(
            "secrets",
            "No embedded secrets",
            "failed",
            f"{len(hits)} potential secret(s) found in generated sources",
            started,
            details="\n".join(hits[:20]),
            suggestion="Remove the flagged values and rotate the exposed credentials.",
        )
    return _check(
        "secrets",
        "No embedded secrets",
        "passed",
        "No credential patterns detected in generated sources",
        started,
    )


def _check_dependencies(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    resolved_root, error = _validate_generated_project_dir(
        root, require_package_json=True
    )
    if error is not None or resolved_root is None:
        return _check(
            "dependencies",
            "Dependencies installed",
            "failed",
            "Generated project validation failed before npm install",
            started,
            details=error,
            suggestion=(
                "Ensure the generated project directory exists under "
                "apps/api/data/generated/ with a valid package.json, then re-run QA."
            ),
        )
    if _resolve_node_executable("npm") is None:
        return _check(
            "dependencies",
            "Dependencies installed",
            "skipped",
            "Node.js toolchain (npm) not available in this environment",
            started,
            suggestion="Install Node.js to enable dependency, type-check and build checks.",
        )
    if (resolved_root / "node_modules").is_dir():
        return _check(
            "dependencies",
            "Dependencies installed",
            "passed",
            "node_modules already present",
            started,
        )
    ok, output = _run_command(
        ["npm", "install", "--no-audit", "--no-fund"],
        resolved_root,
        TIMEOUT_INSTALL_SECONDS,
    )
    if ok:
        return _check(
            "dependencies",
            "Dependencies installed",
            "passed",
            "npm install completed successfully",
            started,
        )
    return _check(
        "dependencies",
        "Dependencies installed",
        "failed",
        "npm install failed",
        started,
        details=output,
        suggestion="Check network access and the generated package.json, then re-run QA.",
    )


def _check_typecheck(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    resolved_root, error = _validate_generated_project_dir(
        root, require_package_json=True
    )
    if (
        error is not None
        or resolved_root is None
        or _resolve_node_executable("npx") is None
        or not (resolved_root / "node_modules").is_dir()
    ):
        return _check(
            "typecheck",
            "TypeScript type check",
            "skipped",
            "Skipped — dependencies or Node.js toolchain unavailable",
            started,
            details=error,
        )
    ok, output = _run_command(
        ["npx", "tsc", "--noEmit"], resolved_root, TIMEOUT_TYPECHECK_SECONDS
    )
    if ok:
        return _check(
            "typecheck",
            "TypeScript type check",
            "passed",
            "tsc --noEmit completed with no errors",
            started,
        )
    return _check(
        "typecheck",
        "TypeScript type check",
        "failed",
        "Type errors reported by tsc",
        started,
        details=output,
        suggestion=(
            "Fix the TypeScript errors listed in details (generated sources), "
            "then re-run QA. Type errors are not auto-fixed — corrections must "
            "be reviewed by a human or agent."
        ),
    )


def _check_build(root: Path) -> dict[str, Any]:
    import time

    started = time.time()
    resolved_root, error = _validate_generated_project_dir(
        root, require_package_json=True
    )
    if (
        error is not None
        or resolved_root is None
        or _resolve_node_executable("npx") is None
        or not (resolved_root / "node_modules").is_dir()
    ):
        return _check(
            "build",
            "Production build",
            "skipped",
            "Skipped — dependencies or Node.js toolchain unavailable",
            started,
            details=error,
        )
    ok, output = _run_command(
        ["npx", "vite", "build"], resolved_root, TIMEOUT_BUILD_SECONDS
    )
    if ok:
        return _check(
            "build",
            "Production build",
            "passed",
            "vite build completed successfully",
            started,
        )
    return _check(
        "build",
        "Production build",
        "failed",
        "vite build failed",
        started,
        details=output,
        suggestion=(
            "Review the build output in details, correct the generated sources, "
            "then re-run QA."
        ),
    )


def _static_checks(root: Path, generation: GenerationRun) -> list[dict[str, Any]]:
    return [
        _check_structure(root, generation),
        _check_package_json(root),
        _check_css_tokens(root),
        _check_routes(root),
        _check_readme(root),
        _check_secrets(root),
    ]


def _toolchain_checks(root: Path) -> list[dict[str, Any]]:
    return [
        _check_dependencies(root),
        _check_typecheck(root),
        _check_build(root),
    ]


_PLAYWRIGHT_STATE: dict[str, Any] = {"checked": False, "ready": False}


def _playwright_available() -> bool:
    """Cached probe: playwright importable AND chromium binary present."""
    if _PLAYWRIGHT_STATE["checked"]:
        return bool(_PLAYWRIGHT_STATE["ready"])
    try:
        from pathlib import Path as _Path

        from playwright.sync_api import sync_playwright

        with sync_playwright() as probe:
            _PLAYWRIGHT_STATE["ready"] = _Path(
                probe.chromium.executable_path
            ).is_file()
    except Exception:  # noqa: BLE001 — missing dep or browser = honest skip
        _PLAYWRIGHT_STATE["ready"] = False
    _PLAYWRIGHT_STATE["checked"] = True
    return bool(_PLAYWRIGHT_STATE["ready"])


class _DistServer:
    """Serves the built dist/ on an ephemeral localhost port."""

    def __init__(self, root: Path) -> None:
        import functools
        import http.server
        import threading

        dist = root / "dist"

        class _QuietHandler(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args: object) -> None:  # keep QA logs clean
                pass

        handler = functools.partial(_QuietHandler, directory=str(dist))
        self._server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
        self._thread = threading.Thread(
            target=self._server.serve_forever, daemon=True
        )
        self.base_url = f"http://127.0.0.1:{self._server.server_address[1]}"

    def __enter__(self) -> "_DistServer":
        self._thread.start()
        return self

    def __exit__(self, *exc: object) -> None:
        self._server.shutdown()
        self._server.server_close()


def _run_browser_checks(root: Path) -> list[dict[str, Any]]:
    """Console, network, responsive and token-fidelity checks in one session.

    Returns exactly the BROWSER_CHECKS entries (4), each passed/failed/
    skipped with an explicit reason — never a fake pass.
    """
    import time

    started_all = time.time()
    skip_reason = (
        "Browser automation is not enabled in this environment (Playwright "
        "or Chromium unavailable); this check is skipped, not passed."
    )
    if not _playwright_available():
        return [
            _check(check_id, name, "skipped", skip_reason, started_all)
            for check_id, name in BROWSER_CHECKS
        ]
    if not (root / "dist" / "index.html").is_file():
        reason = "No build found to preview — run the build check first."
        return [
            _check(check_id, name, "skipped", reason, started_all)
            for check_id, name in BROWSER_CHECKS
        ]

    from playwright.sync_api import sync_playwright

    console_errors: list[str] = []
    network_errors: list[str] = []
    layout_issues: list[str] = []
    fidelity_notes: list[str] = []

    try:
        with _DistServer(root) as server, sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.on(
                    "console",
                    lambda msg: console_errors.append(f"{msg.type}: {msg.text}")
                    if msg.type == "error"
                    else None,
                )
                page.on(
                    "pageerror",
                    lambda err: console_errors.append(f"pageerror: {err}"),
                )
                page.on(
                    "response",
                    lambda response: network_errors.append(
                        f"{response.status} {response.url}"
                    )
                    if response.status >= 400
                    else None,
                )
                page.goto(server.base_url, wait_until="load", timeout=15000)
                page.wait_for_timeout(600)

                # Responsive layout at the design breakpoints.
                for width in (1440, 768, 390):
                    page.set_viewport_size({"width": width, "height": 900})
                    page.wait_for_timeout(250)
                    metrics = page.evaluate(
                        """() => ({
                            scrollWidth: document.documentElement.scrollWidth,
                            innerWidth: window.innerWidth,
                            textLength: (document.body.innerText || '').trim().length,
                            title: document.title,
                        })"""
                    )
                    if metrics["scrollWidth"] > metrics["innerWidth"] + 2:
                        layout_issues.append(
                            f"{width}px: horizontal overflow "
                            f"(scrollWidth {metrics['scrollWidth']} > "
                            f"innerWidth {metrics['innerWidth']})"
                        )
                    if metrics["textLength"] < 15:
                        layout_issues.append(
                            f"{width}px: page renders almost no text "
                            f"({metrics['textLength']} chars)"
                        )

                # Token fidelity: rendered CSS variables must match the
                # declarations in src/index.css (manifest projection).
                declared = _declared_token_values(root)
                rendered = page.evaluate(
                    """() => {
                        const s = getComputedStyle(document.documentElement);
                        return {
                            background: s.getPropertyValue('--pp-color-background').trim(),
                            text: s.getPropertyValue('--pp-color-text').trim(),
                            brand: s.getPropertyValue('--pp-color-brand').trim(),
                        };
                    }"""
                )
                for token, value in rendered.items():
                    if not value:
                        fidelity_notes.append(f"--pp-color-{token} not rendered")
                    elif token in declared and _normalize_hex_color(
                        value
                    ) != _normalize_hex_color(declared[token]):
                        fidelity_notes.append(
                            f"--pp-color-{token}: declared {declared[token]} "
                            f"but rendered {value}"
                        )
            finally:
                browser.close()
    except Exception as exc:  # noqa: BLE001 — infra failure = honest skip
        reason = f"Browser session failed before checks completed: {exc}"[:500]
        return [
            _check(check_id, name, "skipped", reason, started_all)
            for check_id, name in BROWSER_CHECKS
        ]

    def _result(check_id: str, name: str, problems: list[str], ok_msg: str) -> dict:
        # Duration must cover the actual browser session — capturing the
        # start here (after the work) reported every check as0ms.
        if problems:
            return _check(
                check_id,
                name,
                "failed",
                f"{len(problems)} problem(s) detected",
                started_all,
                details="\n".join(problems[:30]),
                suggestion=(
                    "Fix the issues listed in details in the generated "
                    "sources, rebuild, then re-run QA."
                ),
            )
        return _check(check_id, name, "passed", ok_msg, started_all)

    by_id = {check_id: name for check_id, name in BROWSER_CHECKS}
    return [
        _result(
            "browser_console",
            by_id["browser_console"],
            console_errors,
            "No console or page errors during render",
        ),
        _result(
            "browser_network",
            by_id["browser_network"],
            network_errors,
            "All network requests succeeded (no 4xx/5xx)",
        ),
        _result(
            "browser_responsive",
            by_id["browser_responsive"],
            layout_issues,
            "No horizontal overflow and content present at 1440/768/390",
        ),
        _result(
            "browser_ui_compare",
            by_id["browser_ui_compare"],
            fidelity_notes,
            "Rendered design tokens match the manifest-projected CSS",
        ),
    ]


def _normalize_hex_color(value: str) -> str:
    """Lowercase + expand shorthand hex so minified #fff == source #ffffff.

    The QA browser serves the *built* app (cssnano/lightningcss shorten
    #ffffff → #fff) while the declared side reads src/index.css — the two
    must compare as colors, not raw strings.
    """
    v = value.strip().lower()
    if v.startswith("#") and len(v) in (4, 5):  # #rgb / #rgba
        return "#" + "".join(ch * 2 for ch in v[1:])
    return v


def _declared_token_values(root: Path) -> dict[str, str]:
    """Parse --pp-color-* declarations from the generated index.css."""
    import re as _re

    css_path = root / "src" / "index.css"
    if not css_path.is_file():
        return {}
    css = css_path.read_text(encoding="utf-8")
    found: dict[str, str] = {}
    for key in ("background", "text", "brand"):
        match = _re.search(rf"--pp-color-{key}\s*:\s*(#[0-9a-fA-F]{{3,8}})", css)
        if match:
            found[key] = match.group(1)
    return found


def _fix_regenerate(
    root: Path, session_factory: Callable[[], Any]
) -> tuple[bool, str]:
    """Re-project the latest manifest + analysis into the artifact directory."""
    from app.services.analysis_service import AnalysisService

    session = session_factory()
    try:
        project = session.get(Project, UUID(root.name))
        if project is None:
            return False, "project row disappeared"
        manifest_entry = get_latest_manifest(session, project.id)
        analysis = next(
            (
                item
                for item in AnalysisService.list_project_analyses(
                    session, project.id
                )
                if item.status == "completed" and item.result
            ),
            None,
        )
        if analysis is None:
            return False, "no completed analysis for section content"
        files = code_generator._write_project(  # noqa: SLF001
            project=project,
            manifest=manifest_entry.manifest,
            manifest_version=manifest_entry.version,
            analysis_result=analysis.result,
            root=root,
        )
        return True, f"rewrote {len(files)} files from the design manifest"
    finally:
        session.close()


def _fix_css_tokens(
    root: Path, session_factory: Callable[[], Any]
) -> tuple[bool, str]:
    session = session_factory()
    try:
        project = session.get(Project, UUID(root.name))
        if project is None:
            return False, "project row disappeared"
        manifest_entry = get_latest_manifest(session, project.id)
        token_map, _ = code_generator._color_tokens(manifest_entry.manifest)  # noqa: SLF001
        primary_font, _ = code_generator._font_tokens(manifest_entry.manifest)  # noqa: SLF001
        css = code_generator._build_index_css(token_map, primary_font)  # noqa: SLF001
        (root / "src" / "index.css").write_text(css, encoding="utf-8")
        return True, "rewrote src/index.css from the design manifest"
    finally:
        session.close()


# check_id -> (fix label, fix function). Everything else is suggestion-only.
AUTO_FIXES: dict[
    str,
    tuple[str, Callable[[Path, Callable[[], Any]], tuple[bool, str]]],
] = {
    "structure": ("regenerate_project", _fix_regenerate),
    "package_json": ("regenerate_project", _fix_regenerate),
    "css_tokens": ("rewrite_index_css", _fix_css_tokens),
    "routes": ("regenerate_project", _fix_regenerate),
    "readme": ("regenerate_project", _fix_regenerate),
}


def execute_qa(
    root: Path,
    generation: GenerationRun,
    session_factory: Callable[[], Any],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], int]:
    """Run all checks and the controlled auto-fix/re-test cycle.

    Returns (checks, fixes_applied, fix_attempts). The fix loop is bounded by
    MAX_FIX_ATTEMPTS; each attempt is logged regardless of outcome.
    """
    checks = _static_checks(root, generation)
    fixes_applied: list[dict[str, Any]] = []
    attempts = 0

    def failed_fixable() -> list[dict[str, Any]]:
        return [
            c
            for c in checks
            if c["status"] == "failed" and c["id"] in AUTO_FIXES
        ]

    while failed_fixable() and attempts < MAX_FIX_ATTEMPTS:
        attempts += 1
        for current in list(failed_fixable()):
            fix_id, fix_fn = AUTO_FIXES[current["id"]]
            try:
                ok, note = fix_fn(root, session_factory)
            except Exception as exc:  # noqa: BLE001 — record, never crash the run
                ok, note = False, f"{type(exc).__name__}: {exc}"[:2000]
            fixes_applied.append(
                {
                    "check_id": current["id"],
                    "fix": fix_id,
                    "attempt": attempts,
                    "result": "applied" if ok else "failed",
                    "note": note[:2000],
                }
            )
            if ok:
                # Re-test only the repaired check (controlled re-test cycle).
                index = checks.index(current)
                if current["id"] == "css_tokens":
                    checks[index] = _check_css_tokens(root)
                else:
                    checks[index] = _check_structure(root, generation) if current["id"] == "structure" else _check_package_json(root) if current["id"] == "package_json" else _check_routes(root) if current["id"] == "routes" else _check_readme(root)

    checks.extend(_toolchain_checks(root))
    checks.extend(_run_browser_checks(root))
    return checks, fixes_applied, attempts


# --------------------------------------------------------------------------- #
# Runner (one active QA run per project, background thread)
# --------------------------------------------------------------------------- #

class QARunner:
    """Runs QA executions in background threads, keyed by run id."""

    def __init__(self, database: Database) -> None:
        self._database = database
        self._lock = threading.Lock()
        self._active: dict[UUID, dict[str, Any]] = {}
        self._by_project: dict[UUID, UUID] = {}

    def submit(self, project_id: UUID) -> QARunRead:
        with self._database.session_factory() as session:
            project = session.get(Project, project_id)
            if project is None:
                raise ProjectNotFoundError(project_id)

            generation = session.execute(
                select(GenerationRun)
                .where(GenerationRun.project_id == project_id)
                .order_by(GenerationRun.created_at.desc(), GenerationRun.id.desc())
                .limit(1)
            ).scalar_one_or_none()
            if generation is None:
                raise QaRequiresGenerationError(
                    project_id,
                    "code generation — generate the application first",
                )
            if generation.status != "completed":
                raise QaRequiresGenerationError(
                    project_id,
                    "latest code-generation run must be completed before QA",
                )

            with self._lock:
                if project_id in self._by_project:
                    raise QaConflictError(project_id)

                run = QARun(
                    project_id=project_id,
                    generation_run_id=generation.id,
                    status="queued",
                    checks=[],
                    fixes_applied=[],
                )
                session.add(run)
                session.commit()
                session.refresh(run)

                read = QARunRead.model_validate(run)
                thread = threading.Thread(
                    target=self._execute,
                    args=(run.id, project_id),
                    name=f"qa-{str(project_id)[:8]}",
                    daemon=True,
                )
                self._active[run.id] = {"thread": thread, "project_id": project_id}
                self._by_project[project_id] = run.id
                thread.start()
                return read

    def _execute(self, run_id: UUID, project_id: UUID) -> None:
        try:
            with self._database.session_factory() as session:
                run = session.get(QARun, run_id)
                if run is None:
                    return
                run.status = "running"
                run.started_at = utc_now()
                session.commit()

                generation = session.get(GenerationRun, run.generation_run_id)
                if generation is None:
                    raise GenerationRunNotFoundError(project_id, str(run_id))

            root = code_generator.GENERATED_ROOT / str(project_id)
            checks, fixes, attempts = execute_qa(
                root, generation, self._database.session_factory
            )

            passed = sum(1 for c in checks if c["status"] == "passed")
            failed = sum(1 for c in checks if c["status"] == "failed")
            skipped = sum(1 for c in checks if c["status"] == "skipped")

            with self._database.session_factory() as session:
                run = session.get(QARun, run_id)
                if run is None:
                    return
                run.status = "completed"
                run.checks = checks
                run.fixes_applied = fixes
                run.fix_attempts = attempts
                run.passed_count = passed
                run.failed_count = failed
                run.skipped_count = skipped
                run.finished_at = utc_now()
                session.commit()
        except Exception as exc:  # noqa: BLE001 — QA failures persist on the record
            try:
                with self._database.session_factory() as session:
                    run = session.get(QARun, run_id)
                    if run is not None:
                        run.status = "failed"
                        run.error_code = type(exc).__name__
                        run.error_message = str(exc)[:2000]
                        run.finished_at = utc_now()
                        session.commit()
            except Exception:  # noqa: BLE001
                pass
        finally:
            with self._lock:
                self._active.pop(run_id, None)
                if self._by_project.get(project_id) == run_id:
                    self._by_project.pop(project_id, None)

    def recover_stalled(self) -> int:
        """Mark runs left 'queued'/'running' by a crash as failed. Returns count."""
        with self._database.session_factory() as session:
            stalled = session.execute(
                select(QARun).where(QARun.status.in_(("queued", "running")))
            ).scalars().all()
            for run in stalled:
                run.status = "failed"
                run.error_code = "InterruptedRun"
                run.error_message = (
                    "QA run was interrupted by a server restart before completion"
                )
                run.finished_at = utc_now()
            session.commit()
            return len(stalled)

    def get_status(self, run_id: UUID) -> str | None:
        with self._database.session_factory() as session:
            run = session.get(QARun, run_id)
            return run.status if run is not None else None

    def active_run_ids(self) -> list[UUID]:
        with self._lock:
            return list(self._active)
