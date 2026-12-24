"""Generate a runnable React + TypeScript application from a manifest.

The generator is deterministic and template-driven: it consumes the
project's latest design manifest (structure, tokens, components) plus the
latest completed analysis (section body text) and writes a self-contained
Vite + React + TypeScript + Tailwind project under
``apps/api/data/generated/<project_id>/``.

Honesty rules:

* Token values come from the manifest; when a semantic role (background,
  text, brand) was never observed, a clearly documented fallback default
  is used and listed in the generated README instead of being presented
  as an observed value.
* Generated files are tracked per run so the export stage can deliver
  exactly what was produced.
"""

from __future__ import annotations

import json
import re
import shutil
import uuid
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from app.core.exceptions import (
    GenerationRunNotFoundError,
    ProjectNotFoundError,
)
from app.core.logging import logger
from app.db.database import utc_now
from app.models.generation import GenerationRun
from app.models.project import Project
from app.schemas.design_manifest import DesignManifest as DesignManifestSchema
from app.schemas.generation import GenerationRunRead
from app.services import layout_engine
from app.services import design_manifest_service
from app.services.analysis_service import AnalysisService

GENERATED_ROOT = Path(__file__).resolve().parents[2] / "data" / "generated"

# Fallback defaults used only when a semantic role was never observed.
# Every fallback is reported in the generated README.
ROLE_FALLBACKS = {
    "background": "#ffffff",
    "text": "#111827",
    "brand": "#2563eb",
}


# ------------------------------------------------------------------- helpers


def _slugify(value: str, fallback: str = "page") -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug[:48] or fallback


def _package_name(value: str) -> str:
    slug = _slugify(value, "pixelpilot-app")
    if slug[0].isdigit():
        slug = f"app-{slug}"
    return slug


def _obs_value(observation: Any) -> Any:
    if not isinstance(observation, dict):
        return None
    if observation.get("provenance") == "unavailable":
        return None
    return observation.get("value")


def _jsx_escape(value: str) -> str:
    """Escape text for use inside JSX children and attribute strings."""
    return (
        value.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("{", "&#123;")
        .replace("}", "&#125;")
        .replace('"', "&quot;")
    )


def _ts_string(value: str) -> str:
    """A safe TypeScript string literal."""
    return json.dumps(value, ensure_ascii=False)


def _json_content(payload: dict[str, Any]) -> str:
    return json.dumps(payload, indent=2, ensure_ascii=False) + "\n"


# ------------------------------------------------------------ token extraction


def _color_tokens(manifest: DesignManifestSchema) -> tuple[dict[str, str], list[str]]:
    """Map manifest color styles to CSS custom properties.

    Returns the token map plus the list of roles that fell back to
    defaults because they were never observed.
    """
    tokens: dict[str, str] = {}
    fallbacks: list[str] = []
    for style in manifest.styles.colors:
        key = style.name.split("/", 1)[-1]
        slug = _slugify(key, f"color-{len(tokens) + 1}")
        if slug not in tokens:
            tokens[slug] = style.value

    for role, default in ROLE_FALLBACKS.items():
        if role not in tokens:
            tokens[role] = default
            fallbacks.append(role)
    return tokens, fallbacks


def _font_tokens(manifest: DesignManifestSchema) -> tuple[str | None, list[str]]:
    families: list[str] = []
    for style in manifest.styles.typography:
        family = style.typography.font_family
        if family and family not in families:
            families.append(family)
    primary = families[0] if families else None
    return primary, families


# -------------------------------------------------------------- file builders


def _build_package_json(project: Project) -> str:
    return _json_content(
        {
            "name": _package_name(project.name),
            "private": True,
            "version": "0.1.0",
            "type": "module",
            "scripts": {
                "dev": "vite",
                "build": "tsc --noEmit && vite build",
                "typecheck": "tsc --noEmit",
                "preview": "vite preview",
            },
            "dependencies": {
                "react": "^19.3.1",
                "react-dom": "^19.3.1",
                "react-router-dom": "^7.8.2",
            },
            "devDependencies": {
                "@types/react": "^19.3.3",
                "@types/react-dom": "^19.3.0",
                "@vitejs/plugin-react": "^6.3.1",
                "autoprefixer": "^10.4.20",
                "postcss": "^8.5.6",
                "tailwindcss": "^3.4.17",
                "typescript": "~6.0.3",
                "vite": "^8.4.3",
            },
        }
    )


def _build_vite_config() -> str:
    return """import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0' },
})
"""


def _build_tsconfig() -> str:
    return _json_content(
        {
            "compilerOptions": {
                "target": "ES2022",
                "lib": ["ES2022", "DOM", "DOM.Iterable"],
                "module": "ESNext",
                "moduleResolution": "bundler",
                "jsx": "react-jsx",
                "strict": True,
                "noUnusedLocals": True,
                "noUnusedParameters": True,
                "noFallthroughCasesInSwitch": True,
                "noEmit": True,
                "skipLibCheck": True,
                "isolatedModules": True,
                "esModuleInterop": True,
                "forceConsistentCasingInFileNames": True,
            },
            "include": ["src"],
        }
    )


def _build_tailwind_config() -> str:
    return """/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}
"""


def _build_postcss_config() -> str:
    return """export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
"""


def _build_index_html(title: str) -> str:
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{_jsx_escape(title)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
"""


def _build_index_css(tokens: dict[str, str], primary_font: str | None) -> str:
    lines = [
        "@tailwind base;",
        "@tailwind components;",
        "@tailwind utilities;",
        "",
        ":root {",
    ]
    for key in sorted(tokens):
        lines.append(f"  --pp-color-{key}: {tokens[key]};")
    if primary_font:
        lines.append(f"  --pp-font-primary: {_ts_string(primary_font)};")
    lines.append("}")
    lines.extend(
        [
            "",
            "body {",
            "  margin: 0;",
            "  background: var(--pp-color-background);",
            "  color: var(--pp-color-text);",
            "  font-family: var(--pp-font-primary, system-ui, sans-serif);",
            "}",
            "",
        ]
    )
    return "\n".join(lines)


def _build_tokens_ts(
    manifest: DesignManifestSchema,
    tokens: dict[str, str],
    fallbacks: list[str],
    primary_font: str | None,
) -> str:
    colors = ", ".join(
        f"{_ts_string(key)}: {_ts_string(value)}" for key, value in sorted(tokens.items())
    )
    typography_rows = []
    for style in manifest.styles.typography:
        typo = style.typography
        if typo.font_size is None and typo.font_family is None:
            continue
        typography_rows.append(
            "  { "
            f"name: {_ts_string(style.name)}, "
            f"family: {_ts_string(typo.font_family or '') or 'null'}, "
            f"size: {str(typo.font_size) if typo.font_size is not None else 'null'}, "
            f"weight: {str(typo.font_weight) if typo.font_weight is not None else 'null'} "
            "}"
        )
    typography = ",\n".join(typography_rows)
    return f"""// Generated by PixelPilot AI from the project design manifest.
// Roles listed in FALLBACK_ROLES used documented defaults, not observed values.

export const tokens = {{
  colors: {{ {colors} }},
  primaryFont: {_ts_string(primary_font) if primary_font else 'null'},
  typography: [
{typography}
  ],
}} as const

export const FALLBACK_ROLES: readonly string[] = {json.dumps(fallbacks)}
"""


def _build_main_tsx() -> str:
    return """import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'

const container = document.getElementById('root')
if (!container) {
  throw new Error('Root container #root is missing from index.html')
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
"""


def _build_button_component(manifest: DesignManifestSchema) -> str:
    has_buttons = any(
        component.name.startswith("button/") for component in manifest.components
    )
    note = (
        "// Component definitions observed in the source manifest.\n"
        if has_buttons
        else "// Generic button used because no button components were observed.\n"
    )
    return f"""{note}import type {{ReactNode}} from 'react'

interface ButtonProps {{
  children: ReactNode
  variant?: 'primary' | 'secondary'
  onClick?: () => void
  type?: 'button' | 'submit'
}}

export function Button({{
  children,
  variant = 'primary',
  onClick,
  type = 'button',
}}: ButtonProps) {{
  const className =
    variant === 'primary'
      ? 'inline-flex min-h-10 items-center justify-center rounded-lg bg-[var(--pp-color-brand)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90'
      : 'inline-flex min-h-10 items-center justify-center rounded-lg border border-black/15 px-4 py-2 text-sm font-medium text-[var(--pp-color-text)]'
  return (
    <button type={{type}} onClick={{onClick}} className={{className}}>
      {{children}}
    </button>
  )
}}
"""


def _build_section_component() -> str:
    return """interface SectionProps {
  heading: string
  body?: string
}

export function Section({ heading, body }: SectionProps) {
  return (
    <section className="rounded-xl border border-black/10 bg-white/70 p-6 shadow-sm dark:border-white/10 dark:bg-white/5">
      <h2 className="text-xl font-semibold">{heading}</h2>
      {body && <p className="mt-3 text-sm leading-6 opacity-80">{body}</p>}
    </section>
  )
}
"""


def _section_blocks(
    manifest: DesignManifestSchema,
    analysis_result: dict[str, Any] | None,
) -> dict[str, list[tuple[str, str, str]]]:
    """page id -> [(node_id, heading, body text), ...]"""
    # Heading -> body text from the analysis result, when available.
    texts: dict[str, str] = {}
    if analysis_result:
        for section in _obs_value(analysis_result.get("sections")) or []:
            heading = str(_obs_value(section.get("heading")) or "").strip()
            body = str(_obs_value(section.get("text")) or "").strip()
            if heading and body and heading not in texts:
                texts[heading] = body

    nodes = {node.id: node for node in manifest.nodes}
    blocks: dict[str, list[tuple[str, str, str]]] = {}
    for page in manifest.pages:
        page_blocks: list[tuple[str, str, str]] = []
        for frame_id in page.frame_ids:
            frame = nodes.get(frame_id)
            if frame is None:
                continue
            for child_id in frame.children:
                child = nodes.get(child_id)
                if child is None or child.node_type != "SECTION":
                    continue
                heading = (child.name or child.id).strip()
                page_blocks.append(
                    (child.id, heading, texts.get(heading, ""))
                )
        blocks[page.id] = page_blocks
    return blocks


def _build_page_module(
    index: int,
    page_name: str,
    site_title: str,
    page_description: str,
    blocks: list[tuple[str, str, str]],
    primary_font: str | None,
) -> str:
    font_style = (
        f" style={{{{ fontFamily: {_ts_string(primary_font)} }}}} "
        if primary_font
        else ""
    )
    if blocks:
        body = "\n".join(
            (
                "        <Section\n"
                f"          heading={{{_ts_string(heading)}}}\n"
                + (f"          body={{{_ts_string(text)}}}\n" if text else "")
                + "        />"
            )
            for _, heading, text in blocks
        )
    else:
        body = (
            '        <p className="text-sm opacity-70">\n'
            "          No content sections were observed for this page.\n"
            "        </p>"
        )

    # Only import Section when it is actually rendered — the generated
    # tsconfig has noUnusedLocals, so a stray import fails QA typecheck
    # (seen on sparse sites like example.com with zero content blocks).
    section_import = (
        "import { Section } from '../components/Section'\n" if blocks else ""
    )
    return f"""// Generated by PixelPilot AI — do not edit by hand unless you intend to
// take ownership of this file.
import {{ Button }} from '../components/Button'
{section_import}
const pageTitle = {_ts_string(page_name)}
const siteTitle = {_ts_string(site_title)}

export function Page{index}() {{
  return (
    <main className="min-h-screen bg-[var(--pp-color-background)] text-[var(--pp-color-text)]"{font_style.rstrip()}>
      <header className="mx-auto max-w-4xl px-6 pt-12 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-60">
          {{siteTitle}}
        </p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{{pageTitle}}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 opacity-80">
          {_jsx_escape(page_description)}
        </p>
        <div className="mt-5 flex gap-3">
          <Button>Get started</Button>
          <Button variant="secondary">Learn more</Button>
        </div>
      </header>
      <div className="mx-auto max-w-4xl space-y-5 px-6 pb-16">
{body}
      </div>
    </main>
  )
}}
"""


def _build_app_tsx(
    manifest: DesignManifestSchema,
    pages: list[tuple[int, str, str]],
    site_title: str,
) -> str:
    imports = "\n".join(
        f"import {{ Page{index} }} from './pages/Page{index}'"
        for index, _, _ in pages
    )
    routes = "\n".join(
        f'        <Route path="{path}" element={{<Page{index} />}} />'
        for index, path, _ in pages
    )
    nav_links = "\n".join(
        f'          <Link className="px-3 py-2 text-sm font-medium hover:underline" to="{path}">{_jsx_escape(label)}</Link>'
        for _, path, label in pages
    )
    return f"""import {{ HashRouter, Link, Route, Routes }} from 'react-router-dom'
{imports}

const siteTitle = {_ts_string(site_title)}

export default function App() {{
  return (
    <HashRouter>
      <nav className="border-b border-black/10 bg-white/60 px-4 py-2 dark:border-white/10 dark:bg-black/20">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-1">
          <span className="mr-3 text-sm font-bold">{{siteTitle}}</span>
{nav_links}
        </div>
      </nav>
      <Routes>
{routes}
      </Routes>
    </HashRouter>
  )
}}
"""


def _build_readme(
    project: Project,
    manifest: DesignManifestSchema,
    manifest_version: int,
    token_map: dict[str, str],
    fallbacks: list[str],
    primary_font: str | None,
    used_analysis: bool,
) -> str:
    color_rows = "\n".join(
        f"| `--pp-color-{key}` | `{value}` |"
        for key, value in sorted(token_map.items())
    )
    fallback_note = (
        "None — every semantic role was observed in the source."
        if not fallbacks
        else "The following roles used fallback defaults because they were "
        + "never observed: "
        + ", ".join(f"`{role}`" for role in fallbacks)
        + "."
    )
    return f"""# {project.name}

Generated by **PixelPilot AI** from design manifest version {manifest_version}.

## Run it

```bash
npm install
npm run dev      # start the dev server
npm run build    # typecheck + production build
```

## Color tokens

| Variable | Value |
| --- | --- |
{color_rows}

Primary font: {f"`{primary_font}`" if primary_font else "not observed (system fallback)"}.

## Fallback disclosure

{fallback_note}

## Provenance

- Structure, tokens and components come from the project design manifest
  (generated from the website analysis).
- Section body text{'comes from the completed website analysis.' if used_analysis else 'was unavailable; sections render headings only.'}
- Layout, spacing, radii and shadows were not observable from static
  analysis and use neutral Tailwind defaults.
"""


def _build_gitignore() -> str:
    return """node_modules/
dist/
.env
.env.*
*.log
"""


def _build_vite_env() -> str:
    return """/// <reference types="vite/client" />
"""


# --------------------------------------------------------------- file writing


def _write_project(
    project: Project,
    manifest: DesignManifestSchema,
    manifest_version: int,
    analysis_result: dict[str, Any] | None,
    root: Path,
) -> list[str]:
    """Write the generated application and return its relative file paths."""
    token_map, fallbacks = _color_tokens(manifest)
    primary_font, _ = _font_tokens(manifest)

    site_title = (
        manifest.source.name
        or (manifest.pages[0].name if manifest.pages else None)
        or project.name
    )
    description = project.description or "Generated by PixelPilot AI."
    pages = list(enumerate(manifest.pages, start=1))
    if not pages:
        raise ValueError("The design manifest contains no pages to generate.")

    page_paths = [
        (index, "/" if index == 1 else f"/{_slugify(page.name)}", page.name)
        for index, page in pages
    ]
    blocks = _section_blocks(manifest, analysis_result)

    files: dict[str, str] = {
        "package.json": _build_package_json(project),
        "vite.config.ts": _build_vite_config(),
        "tsconfig.json": _build_tsconfig(),
        "tailwind.config.js": _build_tailwind_config(),
        "postcss.config.js": _build_postcss_config(),
        "index.html": _build_index_html(site_title),
        "README.md": _build_readme(
            project,
            manifest,
            manifest_version,
            token_map,
            fallbacks,
            primary_font,
            analysis_result is not None,
        ),
        ".gitignore": _build_gitignore(),
        "src/main.tsx": _build_main_tsx(),
        "src/index.css": _build_index_css(token_map, primary_font),
        "src/tokens.ts": _build_tokens_ts(
            manifest, token_map, fallbacks, primary_font
        ),
        "src/vite-env.d.ts": _build_vite_env(),
        "src/components/Button.tsx": _build_button_component(manifest),
        "src/components/Section.tsx": _build_section_component(),
        "src/App.tsx": _build_app_tsx(manifest, page_paths, site_title),
    }

    for index, page in pages:
        page_blocks = blocks.get(page.id, [])
        files[f"src/pages/Page{index}.tsx"] = _build_page_module(
            index=index,
            page_name=page.name,
            site_title=site_title,
            page_description=description,
            blocks=page_blocks,
            primary_font=primary_font,
        )

    if root.exists():
        shutil.rmtree(root)
    root.mkdir(parents=True, exist_ok=True)
    for relative, content in files.items():
        target = root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
    captured = layout_engine.load(root.name)
    if captured is not None:
        return sorted([*files, *layout_engine.write_react(root, captured)])
    return sorted(files)


# ----------------------------------------------------------------- entrypoint


def _to_read(run: GenerationRun) -> GenerationRunRead:
    return GenerationRunRead(
        id=run.id,
        project_id=run.project_id,
        status=run.status,
        manifest_version=run.manifest_version,
        files=list(run.files or []),
        file_count=run.file_count,
        error_code=run.error_code,
        error_message=run.error_message,
        created_at=run.created_at,
        started_at=run.started_at,
        finished_at=run.finished_at,
    )


def generate_for_project(
    session: Session,
    project_id: uuid.UUID,
) -> GenerationRunRead:
    """Run code generation synchronously and persist the run record."""
    project = session.get(Project, project_id)
    if project is None:
        raise ProjectNotFoundError(project_id)

    manifest_entry = design_manifest_service.get_latest_manifest(
        session, project_id
    )

    analysis = next(
        (
            item
            for item in AnalysisService.list_project_analyses(session, project_id)
            if item.status == "completed" and item.result
        ),
        None,
    )

    run = GenerationRun(
        id=uuid.uuid4(),
        project_id=project_id,
        status="queued",
        manifest_version=manifest_entry.version,
        files=[],
        file_count=0,
        created_at=utc_now(),
        updated_at=utc_now(),
    )
    session.add(run)
    session.commit()
    session.refresh(run)

    try:
        run.status = "running"
        run.started_at = utc_now()
        run.updated_at = utc_now()
        session.commit()

        files = _write_project(
            project=project,
            manifest=manifest_entry.manifest,
            manifest_version=manifest_entry.version,
            analysis_result=analysis.result if analysis else None,
            root=GENERATED_ROOT / str(project_id),
        )

        run.status = "completed"
        run.files = files
        run.file_count = len(files)
        run.finished_at = utc_now()
        run.updated_at = utc_now()
        run.error_code = None
        run.error_message = None
        session.commit()
        logger.info(
            "Code generation completed project=%s run=%s files=%d",
            project_id,
            run.id,
            len(files),
        )
    except Exception as exc:  # noqa: BLE001 - persist the failure on the run
        session.rollback()
        failed = session.get(GenerationRun, run.id)
        if failed is not None:
            failed.status = "failed"
            failed.error_code = type(exc).__name__
            failed.error_message = str(exc)[:2000] or "Code generation failed."
            failed.finished_at = utc_now()
            failed.updated_at = utc_now()
            session.commit()
        logger.exception(
            "Code generation failed project=%s run=%s", project_id, run.id
        )

    session.refresh(run)
    return _to_read(run)


def get_latest_run(
    session: Session,
    project_id: uuid.UUID,
) -> GenerationRunRead | None:
    from sqlalchemy import select

    if session.get(Project, project_id) is None:
        raise ProjectNotFoundError(project_id)
    record = session.scalar(
        select(GenerationRun)
        .where(GenerationRun.project_id == project_id)
        .order_by(GenerationRun.created_at.desc(), GenerationRun.id.desc())
        .limit(1)
    )
    return _to_read(record) if record else None


def get_run(
    session: Session,
    project_id: uuid.UUID,
    run_id: uuid.UUID,
) -> GenerationRunRead:
    from sqlalchemy import select

    if session.get(Project, project_id) is None:
        raise ProjectNotFoundError(project_id)
    record = session.scalar(
        select(GenerationRun).where(
            GenerationRun.id == run_id,
            GenerationRun.project_id == project_id,
        )
    )
    if record is None:
        raise GenerationRunNotFoundError(project_id, run_id)
    return _to_read(record)
