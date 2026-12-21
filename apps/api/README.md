# PixelPilot API

Local-first FastAPI backend foundation for PixelPilot AI. It persists project metadata in SQLite; it does not store screenshot bytes or call AI services. Project records may reference a Figma design URL, file key, node, page, version, and connection status.

## Requirements

- Python 3.12 or newer
- The pinned packages in `requirements.txt`

## Set up the Python environment

From `apps/api`:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Copy `.env.example` to `.env` to override defaults. The default database is created automatically at `apps/api/data/pixelpilot.db`; that local database file is git-ignored.

## Configure environment

| Variable | Default | Description |
| --- | --- | --- |
| `APP_NAME` | `PixelPilot API` | OpenAPI application title |
| `APP_VERSION` | `0.1.0` | Health and OpenAPI version |
| `ENVIRONMENT` | `development` | Environment label |
| `DATABASE_URL` | SQLite file at `data/pixelpilot.db` | SQLAlchemy database URL; can be changed to a PostgreSQL URL later |
| `CORS_ORIGINS` | `http://localhost:5173`, `http://127.0.0.1:5173` | JSON array of allowed browser origins |
| `LOG_LEVEL` | `INFO` | Python logging level |

The SQLite default uses an absolute path anchored to this backend package, so it remains `apps/api/data/pixelpilot.db` even when Uvicorn is launched from the workspace root. Set `DATABASE_URL` explicitly when using a different database. Do not commit `.env` or credentials.

## Start the backend

From `apps/api` with the virtual environment active:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API listens on `http://127.0.0.1:8000` by default.

- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`
- OpenAPI JSON: `http://127.0.0.1:8000/openapi.json`
- Health: `http://127.0.0.1:8000/health`

## Run the frontend with the backend

In another terminal, copy `apps/web/.env.example` to `apps/web/.env` if needed,
then run:

```powershell
cd apps/web
npm install
npm run dev
```

The default `VITE_API_BASE_URL` is `http://127.0.0.1:8000`. The default CORS
configuration allows the local Vite origins `http://localhost:5173` and
`http://127.0.0.1:5173`. To use another frontend origin, set `CORS_ORIGINS`
explicitly in the backend environment.

## Run tests

Tests use a temporary SQLite database under pytest's temporary directory and never use the development database.

```powershell
python -m pytest -q
```

## API endpoints

All project operations use `/api/v1`.

| Method | Path | Result |
| --- | --- | --- |
| `POST` | `/api/v1/projects` | Create a draft project (`201`) |
| `GET` | `/api/v1/projects?page=1&page_size=20` | Paginated project list |
| `GET` | `/api/v1/projects/{project_id}` | Get a project by UUID |
| `PATCH` | `/api/v1/projects/{project_id}` | Update supplied project metadata |
| `DELETE` | `/api/v1/projects/{project_id}` | Delete a project (`204`) |
| `POST` | `/api/v1/projects/{project_id}/manifests/validate` | Validate a canonical manifest without saving it |
| `POST` | `/api/v1/projects/{project_id}/manifests` | Import a canonical manifest (`201`, or `200` for an identical duplicate) |
| `GET` | `/api/v1/projects/{project_id}/manifests` | List saved manifest versions |
| `GET` | `/api/v1/projects/{project_id}/manifests/latest` | Retrieve the latest manifest |
| `GET` | `/api/v1/projects/{project_id}/manifests/{manifest_id}` | Retrieve a specific manifest |

`GET /health` reports API status, database connectivity, and application version. It returns `503` when the database cannot be reached.

### Create a project

At least one valid HTTP(S) `website_url` or screenshot metadata entry is required. The request fields follow the existing frontend form. If both source types are provided, the URL is recorded as the primary source and screenshot metadata is retained.

```json
{
  "name": "Northstar Finance",
  "description": "A finance dashboard prototype.",
  "website_url": "https://example.com",
  "screenshots": [
    {
      "name": "reference.webp",
      "type": "image/webp",
      "size": 45000
    }
  ],
  "target_devices": ["desktop", "mobile"],
  "theme_preference": "both",
  "design_fidelity": "inspired-reference"
}
```

Example request:

```powershell
$body = @{
  name = "Northstar Finance"
  description = "A finance dashboard prototype."
  website_url = "https://example.com"
  screenshots = @()
  target_devices = @("desktop", "mobile")
  theme_preference = "both"
  design_fidelity = "inspired-reference"
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri "http://127.0.0.1:8000/api/v1/projects" `
  -ContentType "application/json" `
  -Body $body
```

### List, update, and delete

```powershell
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/projects?page=1&page_size=20"
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/projects/{project-id}"

$patch = @{ name = "Northstar Workspace"; theme_preference = "dark" } | ConvertTo-Json
Invoke-RestMethod -Method Patch `
  -Uri "http://127.0.0.1:8000/api/v1/projects/{project-id}" `
  -ContentType "application/json" `
  -Body $patch

Invoke-RestMethod -Method Delete `
  -Uri "http://127.0.0.1:8000/api/v1/projects/{project-id}"
```

## Data and safety notes

- Project IDs are UUIDs. Timestamps are stored and returned as UTC.
- Project names are not unique; the current frontend allows users to reuse a name.
- The database stores screenshot name, MIME type, and byte size only. Image binaries are not uploaded or persisted.
- Validation errors return `422`; malformed UUIDs return `422`; unknown project UUIDs return `404`.
- Database internals and exception traces are logged locally but are not returned in API error bodies.
- CORS allows only the two local Vite origins by default. Change the allowlist explicitly for another local frontend origin.
- PostgreSQL can be selected later with `DATABASE_URL`; no PostgreSQL driver or remote database is configured in this phase.
- The frontend creates and loads projects through this API. Screenshot metadata is saved, but screenshot image bytes are not sent or persisted.
- Projects may include Figma source fields (`figma_file_url`, `figma_file_key`, `figma_node_id`, `figma_page_name`, `figma_version`, and `figma_connection_status`). Figma credentials are not part of project records or API responses.
