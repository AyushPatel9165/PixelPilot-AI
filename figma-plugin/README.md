# PixelPilot Figma plugin

Figma's REST API is **read-only** — it cannot create or edit nodes in a
file. Real generation therefore runs inside **Figma Desktop** through this
development plugin: it fetches PixelPilot's payload endpoint, validates
the schema, creates a new uniquely named page (never modifying or deleting
existing user pages), and builds editable native Figma nodes.

## Install (one time, per machine)

1. Open the **Figma desktop app** (development plugins cannot be imported
   in the browser).
2. Open your destination Figma Design file.
3. Menu → **Plugins → Development → Import plugin from manifest…**
4. Select `figma-plugin/manifest.json` from this repository.

The plugin now appears under **Plugins → Development → PixelPilot Import**.

## Use

1. Run Website Analysis and generate the Design System (or run the
   pipeline) so the project has a manifest.
2. In Figma Desktop: **Plugins → Development → PixelPilot Import**.
3. Paste the **Project ID** (UUID from `.../projects/<id>/figma`), keep
   the API base as `http://localhost:8000` (or `http://127.0.0.1:8000`).
4. Click **Fetch payload & build frames**.

The plugin:

- calls `GET /api/v1/projects/{id}/figma/payload` (with 15s timeout),
- validates `schema === "pixelpilot.figma-payload/1"`, `project.id`,
  `manifest_version`, and frame definitions,
- creates a new uniquely named page (`PixelPilot — <project> (v<version>)`,
  appending `— run N` on retries so existing pages are never overwritten),
- builds reusable **Button components** (`figma.createComponent()`) and
  instances inside sections when supported by the Plugin API,
- builds responsive **Desktop (1440px), Tablet (768px), and Mobile (390px)**
  frames with adaptive padding and vertical Auto Layout,
- renders headings, analysis body copy, colour token swatches (with hex
  labels), and a typography specimen,
- stays open to display the actual generation report (page name, created
  frames & widths, sections, nodes, components, instances, Auto Layout
  status, skipped/failed operations, warnings, measured duration),
- best-effort posts the report to `POST /api/v1/projects/{id}/figma/report`
  so the web workspace displays real verified results instead of demo data.

## Auto bridge (optional)

Tick **Auto-render validated projects (bridge)** to poll
`GET /api/v1/figma/bridge/feed?since=<last-rendered-key>` every 5 seconds.
The plugin only renders when `validation === "passed"`, `has_update === true`,
and the payload passes schema validation.

## Security notes

- `manifest.json` allows network access **only** to
  `http://localhost:8000` and `http://127.0.0.1:8000`.
- No API token is embedded or accepted by the plugin.
- Local REST API verification (`FIGMA_API_TOKEN`) is optional and does not
  block local Plugin API generation.
