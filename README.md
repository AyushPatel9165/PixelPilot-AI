# PixelPilot AI

**Autonomous Website → Figma → Code → QA → Delivery platform.**
Local-first, zero-cost storage: FastAPI + SQLite backend, React/Vite/TypeScript/Tailwind frontend.

## Screens

| # | Screen | Route |
|---|--------|-------|
| 1 | Dashboard (reference hero, metrics, 30-day chart, activity feed) | `/dashboard` |
| 2 | Create New Project | `/projects/new` |
| 3 | Website Analysis (live URL + fixtures, SSRF-guarded) | `/projects/:id/analysis` |
| 4 | Design System (versioned manifests from real analysis) | `/projects/:id/design-system` |
| 5 | Figma Generation (live connection, file verify, **plugin payload**) | `/projects/:id/figma` |
| 6 | Code Generation (manifest → runnable React app) | `/projects/:id/code` |
| 7 | Validation & QA (13 checks, bounded auto-fix) | `/projects/:id/qa` |
| 8 | Live Preview (1440/768/390 viewports) | `/projects/:id/preview` |
| 9 | Agent Activity (real aggregated timeline) | `/projects/:id/activity` |
| 10 | Export & Delivery (source ZIP, JSON archive, agent bundle) | `/projects/:id/export` |

## Architecture

```mermaid
flowchart TB
    subgraph WEB["Frontend — apps/web (React 19 · Vite · TypeScript · Tailwind)"]
        direction LR
        PAGES["10 screens<br/>Dashboard · Create · Analysis · Design System · Figma<br/>Code · QA · Preview · Activity · Export"]
        CLIENT["API client<br/>polling for background jobs"]
        PAGES --> CLIENT
    end

    subgraph API["Backend — apps/api (FastAPI · Pydantic)"]
        direction TB
        ROUTES["REST layer  /api/v1<br/>projects · analyses · manifests · generations · qa<br/>preview · export · activity · stats · figma · pipeline"]
        SERVICES["Domain services<br/>website_analyzer (SSRF-guarded) · design_system<br/>code_generator · figma_service · stats/activity"]
        JOBS["Background runners<br/>AnalysisRunner · QARunner · PipelineRunner<br/>status machine: queued → running → completed/failed<br/>startup recovery marks stalled jobs failed"]
        ROUTES --> SERVICES
        SERVICES --> JOBS
    end

    subgraph STORE["Local storage — zero-cost, local-first"]
        direction TB
        DB[("SQLite · pixelpilot.db<br/>projects · analyses · design_manifests<br/>generation_runs · qa_runs")]
        FS[("data/generated/project-id/<br/>runnable Vite app source + dist build")]
    end

    EXT[("External systems<br/>Figma REST API — read-only connection + verify<br/>Figma dev plugin — builds real frames from payload<br/>target websites — SSRF-guarded fetch")]

    CLIENT -->|"JSON over /api/v1<br/>(vite proxy in dev · nginx in Docker)"| ROUTES
    SERVICES --> DB
    SERVICES --> FS
    SERVICES -.->|"read-only"| EXT
```

**Layers, top to bottom:**

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | React 19 + Vite + TS + Tailwind | 10 screens, polling UIs for background jobs, viewport preview |
| REST API | FastAPI + Pydantic (strict schemas) | Validation, status codes (202/409/404 semantics), OpenAPI at `/docs` |
| Domain services | Pure Python | Analysis, manifest projection, code generation, Figma client, stats |
| Background runners | Threads + SQLite status machine | Long jobs (analysis, QA) with cancel/retry, one active run per project |
| Storage | SQLite + local filesystem | All artifacts local; nothing leaves the machine except listed externals |

## Workflow

The delivery pipeline — every arrow is a real API transition:

```mermaid
flowchart LR
    S1["<b>1 · Website Analysis</b><br/>live URL or fixture<br/>SSRF-guarded fetch<br/>→ AnalysisResult"] --> S2["<b>2 · Design System</b><br/>manifest v1..n from analysis<br/>observed / inferred provenance<br/>content-hash dedup"]
    S2 --> S3["<b>3 · Figma</b><br/>token connection<br/>live file verify<br/>version persisted"]
    S2 --> S4["<b>4 · Code Generation</b><br/>manifest → Vite React app<br/>tokens · components · pages<br/>→ GenerationRun (16 files)"]
    S4 --> S5["<b>5 · Validation & QA</b><br/>13 checks (structure → build)<br/>auto-fix ≤ 2 attempts, logged<br/>honest browser skips"]
    S5 --> S6["<b>6 · Live Preview</b><br/>built dist served<br/>1440 / 768 / 390 viewports"]
    S5 --> S7["<b>7 · Export & Delivery</b><br/>source.zip · archive.json<br/>git push steps"]
    S8["<b>Agent Activity</b><br/>timeline aggregated from<br/>all persisted stage records"] -.-> S1
    S8 -.-> S2
    S8 -.-> S4
    S8 -.-> S5
    S9["<b>Dashboard</b><br/>workflow metrics<br/>GET /stats/dashboard"] -.-> S8
```

### Stage reference

| # | Stage | Endpoint | Service | Artifact | Execution |
|---|-------|----------|---------|----------|-----------|
| 1 | Website Analysis | `POST /analyses` | `analysis_runner` + `website_analyzer` | `AnalysisResult` observations | background thread, poll status |
| 2 | Design System | `POST /manifests/generate` | `design_manifest_service` | `DesignManifest` v1..n | synchronous |
| 3 | Figma verify | `POST /figma/verify` | `figma_service` (REST) | file metadata + `connected` status | synchronous + HTTP |
| 4 | Code Generation | `POST /generation` | `code_generator` | 16-file Vite app + run record | synchronous |
| 5 | Validation & QA | `POST /qa` | `qa_runner` | 13-check report (9 executable + 4 Chromium) + auto-fix log | background thread, poll status |
| 6 | Live Preview | `GET /preview/` | static file server | `dist/` (SPA + hashed assets) | on demand |
| 7 | Export & Delivery | `GET /export/…` | zipfile / json builders | `source.zip`, `archive.json` | on demand |
| — | Agent Activity | `GET /activity` | `activity_service` | newest-first event feed | derived |
| — | Dashboard metrics | `GET /stats/dashboard` | `stats_service` | counters + 30-day buckets + event feed | derived |
| — | **One-click pipeline** | `POST /projects/{id}/pipeline` | `pipeline_runner` | analysis → manifest → code → QA as one run | background thread, per-stage status |
| — | **One-input agent** | `POST /agents/run` | `agents` route + `source_classifier` | name or URL → project + full pipeline; resolved URL, source type and identity returned | synchronous resolve, background pipeline |
| — | Figma plugin payload | `GET /projects/{id}/figma/payload` | `figma_payload_service` | tokens/frames/sections JSON for the dev plugin | derived |

### Design principles

- **Explicit status machines** — every job moves `queued → running → completed/failed`;
  startup recovery marks anything stalled by a crash as `failed` (never stuck).
- **Bounded autonomy** — auto-fix loops capped at 2 attempts with a full log,
  analysis retries capped at 3, browser checks skip with reasons instead of faking passes.
- **Determinism** — manifest generation dedups by content hash; code generation is a
  pure projection of manifest + analysis (same inputs → same files).
- **Honest provenance** — observed vs inferred vs unavailable values are labelled
  everywhere; fallback tokens are disclosed in the generated README.
- **Security boundaries** — SSRF guard on fetches, path confinement on preview
  assets, tokens stay server-side in git-ignored `.env`.

## Quick start (local)

```bash
# API — http://localhost:8000  (docs at /docs)
cd apps/api
python -m venv .venv && . .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m playwright install chromium   # real browser QA checks
uvicorn --factory app.main:create_app --host 0.0.0.0 --port 8000

# Web — http://localhost:5173 (proxies /api to :8000)
cd apps/web
npm ci
npm run dev
```

VS Code users can instead run the **Setup API**, **Setup Web**, **API
server (uvicorn)** and **Web dev server (vite)** tasks from
[`.vscode/tasks.json`](.vscode/tasks.json). Then give the agent a website
name or URL on the Agent screen (`/agent`) — it resolves the reference,
runs analysis → design system → Figma payload → code → QA, and shows the
full design-validation checklist with a reason for every check.

## Quick start (Docker)

```bash
docker compose up --build
# Web UI → http://localhost:8080
# API    → http://localhost:8000
```

SQLite data and generated applications persist in the `api-data` volume.

### Real Figma generation (dev plugin)

Figma's REST API is read-only, so file generation ships as a loadable
development plugin in [`figma-plugin/`](figma-plugin/):

1. Figma **desktop app** → *Plugins → Development → Import plugin from
   manifest…* → select `figma-plugin/manifest.json` (one-time).
2. Run the pipeline (or analysis + design system) so a manifest exists.
3. *Plugins → Development → PixelPilot Import* → paste the project ID →
   **Fetch & build frames** — editable frames land on a new page.

Full walkthrough: [`figma-plugin/README.md`](figma-plugin/README.md).
The plugin only reaches `http://localhost:8000` and carries no token.
- **Auto bridge:** tick *Auto-render new projects* in the plugin — it polls
  `GET /api/v1/figma/bridge/feed` every 5s and renders new payloads with zero
  clicks (last key stored in file plugin data; manual imports count too).

To enable live Figma verification, create `apps/api/.env` (or a `.env` next
to `docker-compose.yml`) with:

```
FIGMA_API_TOKEN=figd_...
```

## Tests & CI

```bash
cd apps/api && python -m pytest tests -q   # 285 backend tests (+3 opt-in Playwright UI tests, skipped by default)
cd apps/web && npm run typecheck && npm run lint && npm test && npm run build   # 36 web tests
node --test figma-plugin/code.test.mjs   # 9 plugin tests (mock figma object)
```

Real-UI Playwright tests live in `apps/api/tests/test_ui_playwright.py`.
They drive the actual web UI in Chromium (AI Agent name run, New Project,
every project page, export downloads with console/page-error/request
collection) and are **opt-in**, because they need the servers and a
browser binary:

```bash
python -m playwright install chromium   # one-time (apps/api venv)
# start API (uvicorn, port 8000) and web (npm run dev, port 5173), then:
PIXELPILOT_E2E_UI=1 python -m pytest tests/test_ui_playwright.py -q
```

On Windows PowerShell, set the flag with `$env:PIXELPILOT_E2E_UI="1"`
first. Without the flag — or without Chromium installed — the tests
**skip with an explicit reason**; they never fake a pass.

GitHub Actions (`.github/workflows/ci.yml`) runs backend tests, frontend
typecheck/lint/build, and builds both Docker images on every push.

## Repository layout

```
apps/api/     FastAPI backend (routes, services, models, tests)
apps/web/     React + Vite frontend
figma-plugin/ Figma dev plugin (manifest + code.js + import guide)
docs/         Requirements traceability & design audit
design-reference/  Exported Figma design references
```

## Limitations

- **Figma generation needs the desktop plugin.** Figma's REST API is
  read-only: `FIGMA_API_TOKEN` only powers connection/file verification.
  Creating frames requires Figma Desktop with the bundled dev plugin
  (`figma-plugin/`), and the plugin/API only talk over
  `http://localhost` / `http://127.0.0.1` (enforced in `manifest.json`).
- **Screenshot-reference analysis is not supported yet.** No vision model
  is configured; uploaded screenshots are stored as visual reference
  only and are never analysed. Screenshot-only projects do not
  auto-start the demo fixture — add a website URL (or explicitly choose
  fixture mode) to run the pipeline.
- **Captured-layout React is a faithful projection, not a copy-paste.**
  When a real layout is captured, generated pages reuse the captured
  DOM/styles at 1440/768/390 (including `::before`/`::after`), but web
  fonts are not embedded (fallback font metrics can shift text wrapping)
  and video, canvas and animations are not reproduced. Without a
  captured layout the generator falls back to the manifest template,
  disclosed in the generated README and the validation report.
- **Browser-dependent stages need Chromium + internet.**
  `python -m playwright install chromium` enables real browser capture,
  visual-match scoring and the 4 browser QA checks. Without it those
  checks report `skipped`/`unavailable` with reasons — never passing —
  and delivery validation fails the visual-match check honestly.
- **Delivery bar:** visual match passes at ≥85% similarity with ≥95%
  text coverage (60–84% = warning, below = failed). A failed or warning
  delivery is reported as-is; thresholds are never lowered to pass.
- **TLS:** outbound HTTPS verification uses the standard CA bundle
  honoured via `SSL_CERT_FILE`. Behind a TLS-inspecting proxy, point
  `SSL_CERT_FILE` at your proxy CA bundle or live fetches will fail
  certificate verification (reported, not silently skipped).

## Security & autonomy boundaries

- Live website analysis: SSRF-guarded fetches (private ranges blocked),
  redirect limits, 15s timeout, 2MB cap.
- Auto-fix loops are capped (max 2 attempts) and fully logged.
- Browser QA runs real Chromium (console, failed requests, overflow at
  1440/768/390, token fidelity); if Chromium is unavailable the checks
  skip with an explicit reason — never reported as passing.
- Tokens (`FIGMA_API_TOKEN`) stay server-side in git-ignored `.env`.
