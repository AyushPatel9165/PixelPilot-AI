# PixelPilot Figma plugin

Figma's REST API is **read-only** — it cannot create or edit nodes in a
file. Real generation therefore ships as a loadable development plugin
that builds the design from PixelPilot's payload endpoint as editable
frames (headings, body copy, buttons, colour swatches, type specimen).

## Install (one time, per machine)

1. Open the **Figma desktop app** (plugins cannot be imported in the
   browser).
2. Open any file (the PixelPilot file or a scratch file).
3. Menu → **Plugins → Development → Import plugin from manifest…**
4. Select `figma-plugin/manifest.json` from this repository.

The plugin now appears under **Plugins → Development → PixelPilot Import**.

## Use

1. Run the PixelPilot pipeline (or generate analysis + design system) so
   a manifest exists, e.g. `POST /api/v1/projects/{id}/pipeline` with
   `mode: "fixture"`, or use an existing project.
2. In Figma: **Plugins → Development → PixelPilot Import**.
3. Paste the **Project ID** (shown in the app URL:
   `.../projects/<id>/overview`), keep the API base as
   `http://localhost:8000` (change it if the API runs elsewhere).
4. Click **Fetch & build frames**.

The plugin calls `GET /api/v1/projects/{id}/figma/payload`, creates a new
page named `PixelPilot — <project>`, and builds one 1440px frame per
manifest frame containing:

- the project name as a brand eyebrow,
- every section heading + the body copy captured by website analysis,
- action buttons (labels from the analysis, fallback to manifest
  components),
- a swatch strip of the manifest colour tokens,
- a typography specimen using the manifest font family.

Everything lands as native, editable Figma nodes — select any text or
rectangle and edit it like a hand-made design.

## Auto bridge — zero clicks per project

Tick **Auto-render new projects (bridge)** in the plugin panel (keep the
plugin open). The plugin then polls the stateless feed every5 seconds:

```
GET /api/v1/figma/bridge/feed?since=<last-rendered-key>
```

- The feed returns the newest manifest-backed payload with a
  `key` (`project_id:manifest_version`) — but only once the project's
  **delivery validation checklist passes** (analysis → manifest →
  tokens → payload → frame dimensions → code → QA). Until then the
  response carries `validation: "failed"` and no payload, so Figma
  only ever receives validated, well-formed output.
- When the key differs from the last render (stored in the file's root
  plugin data), the plugin builds the frames and stores the new key —
  so nothing is ever rendered twice, even across plugin restarts.
- Manual **Fetch & build frames** imports record the key too, so Auto
  will not repeat a project you already imported by hand.

Workflow: install once → tick Auto → use PixelPilot normally; every
completed project appears in Figma on its own.

## Security notes

- The plugin manifest allows network access **only** to
  `http://localhost:8000` / `http://127.0.0.1:8000` (the local API).
- No API token is embedded: the payload endpoint serves generated design
  data only, never credentials.
- `manifest.json` `id` is a local development id — it is not published to
  the Figma Community.
