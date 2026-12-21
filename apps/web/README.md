# PixelPilot AI — Web

React + TypeScript frontend for the PixelPilot project workspace. Project data is
loaded from the local FastAPI API; analysis, design-system, and Figma workflows
remain demo experiences and do not call external services.

## Requirements

- Node.js 20.19+ (or a compatible newer LTS release)
- npm
- Python 3.12+ for the API

## Configure the API

Copy `.env.example` to `.env` in `apps/web`:

```powershell
Copy-Item .env.example .env
```

Set `VITE_API_BASE_URL` to the local API origin if it differs from
`http://127.0.0.1:8000`. Restart Vite after changing environment values. The
backend's default CORS allowlist includes `http://localhost:5173` and
`http://127.0.0.1:5173`.

## Run both services

Start the backend in one terminal:

```powershell
cd apps/api
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the frontend in another terminal:

```powershell
cd apps/web
npm install
npm run dev
```

Vite prints its local URL when the server starts. API documentation is at
`http://127.0.0.1:8000/docs`.

## Checks

From `apps/web`:

```powershell
npm run typecheck
npm run lint
npm run build
```

## Persistence notes

- Projects are created, listed, and loaded from the local API database.
- Screenshot names, MIME types, and sizes are saved; image bytes and previews are
  not uploaded or persisted.
- The analysis and design-system pages remain demo experiences.
- The Figma workspace saves real project Figma source fields and keeps the existing
  generation preview as a demo until the extraction workflow is implemented.
