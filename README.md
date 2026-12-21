# PixelPilot AI

**Autonomous Website → Figma → Code → QA → Delivery platform.**
Local-first, zero-cost storage: FastAPI + SQLite backend, React/Vite/TypeScript/Tailwind frontend.

## Screens

| # | Screen | Route |
|---|--------|-------|
| 1 | Dashboard (workflow metrics) | `/dashboard` |
| 2 | Create New Project | `/projects/new` |
| 3 | Website Analysis (live URL + fixtures, SSRF-guarded) | `/projects/:id/analysis` |
| 4 | Design System (versioned manifests from real analysis) | `/projects/:id/design-system` |
| 5 | Figma Generation (live connection + file verification) | `/projects/:id/figma` |
| 6 | Code Generation (manifest → runnable React app) | `/projects/:id/code` |
| 7 | Validation & QA (13 checks, bounded auto-fix) | `/projects/:id/qa` |
| 8 | Live Preview (1440/768/390 viewports) | `/projects/:id/preview` |
| 9 | Agent Activity (real aggregated timeline) | `/projects/:id/activity` |
| 10 | Export & Delivery (source ZIP + JSON archive) | `/projects/:id/export` |

## Quick start (local)

```bash
# API — http://localhost:8000  (docs at /docs)
cd apps/api
pip install -r requirements.txt
uvicorn --factory app.main:create_app --host 0.0.0.0 --port 8000

# Web — http://localhost:5173 (proxies /api to :8000)
cd apps/web
npm ci
npm run dev
```

## Quick start (Docker)

```bash
docker compose up --build
# Web UI → http://localhost:8080
# API    → http://localhost:8000
```

SQLite data and generated applications persist in the `api-data` volume.
To enable live Figma verification, create `apps/api/.env` (or a `.env` next
to `docker-compose.yml`) with:

```
FIGMA_API_TOKEN=figd_...
```

## Tests & CI

```bash
cd apps/api && python -m pytest tests -q   # 176 tests
cd apps/web && npm run typecheck && npm run lint && npm run build
```

GitHub Actions (`.github/workflows/ci.yml`) runs backend tests, frontend
typecheck/lint/build, and builds both Docker images on every push.

## Repository layout

```
apps/api/     FastAPI backend (routes, services, models, tests)
apps/web/     React + Vite frontend
docs/         Requirements traceability & design audit
design-reference/  Exported Figma design references (40 screens)
```

## Security & autonomy boundaries

- Live website analysis: SSRF-guarded fetches (private ranges blocked),
  redirect limits, 15s timeout, 2MB cap.
- Auto-fix loops are capped (max 2 attempts) and fully logged.
- Browser QA checks are skipped with explicit reasons until an approved
  browser dependency exists — never reported as passing.
- Tokens (`FIGMA_API_TOKEN`) stay server-side in git-ignored `.env`.
