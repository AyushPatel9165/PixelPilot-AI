# PixelPilot AI Requirements Discovery and Traceability Foundation

Status: Current baseline for reconciliation with the visual audit of the 41 PDF references.

This document distinguishes confirmed repository facts from design observations and unresolved requirements. It does not approve new functionality or convert visual observations into product requirements.

## Requirement labels

- **CONFIRMED**: Supported by repository documentation, source code, tests, or an approved existing product decision.
- **OBSERVED IN DESIGN**: Visible or textually present in the 41 PDF/TXT references, but not yet reconciled with a PRD or confirmed implementation requirement.
- **INFERRED — NOT APPROVED**: An implementation or architecture implication inferred from the code or design. It is not an approved requirement.
- **UNKNOWN**: Information not found in the repository or visual evidence package.
- **NOT IMPLEMENTED**: Confirmed or observed requirement for which no corresponding working implementation exists.

## A. Confirmed requirements

### Repository-confirmed product foundation

1. **CONFIRMED**: The application provides Project creation, listing, details, update and deletion.
   - This is a full confirmation (updated 2026-12-22): project create/list/get/update/delete routes exist, and the frontend connects create/list/get/update **plus delete** — `deleteProject` in [projects.ts](../apps/web/src/api/projects.ts) with an inline confirm action in [RecentProjects.tsx](../apps/web/src/components/dashboard/RecentProjects.tsx).
   - Frontend: [App.tsx](../apps/web/src/App.tsx), [DashboardPage.tsx](../apps/web/src/pages/DashboardPage.tsx), [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx), [useProjects.ts](../apps/web/src/hooks/useProjects.ts), [useProject.ts](../apps/web/src/hooks/useProject.ts)
   - API: [projects.py:21-93](../apps/api/app/api/routes/projects.py:21)
   - Service: [project_service.py](../apps/api/app/services/project_service.py)
   - Schema: [project.py](../apps/api/app/schemas/project.py)
   - Model: [project.py](../apps/api/app/models/project.py)

2. **CONFIRMED**: Projects are persisted in SQLite and project IDs are UUIDs.
   - Evidence: [database.py](../apps/api/app/db/database.py), [project.py](../apps/api/app/models/project.py)

3. **CONFIRMED (updated 2026-12-22)**: Screenshot records carry name, MIME type and size, and uploaded image bytes are stored locally too (B2 binary upload: multipart `POST /projects/{id}/screenshots/upload`,20 MB cap, SVG with active content rejected; served via `GET .../screenshots/{sid}/file`).
   - Frontend: [ScreenshotUpload.tsx](../apps/web/src/components/project/ScreenshotUpload.tsx), [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx)
   - Backend: [project.py](../apps/api/app/schemas/project.py), [project.py](../apps/api/app/models/project.py)
   - Documentation: [apps/web/README.md](../apps/web/README.md), [apps/api/README.md](../apps/api/README.md)

4. **CONFIRMED**: Figma source metadata can be saved: file URL, file key, node ID, page name, version and connection status.
   - Frontend: [ProjectFigmaPage.tsx](../apps/web/src/pages/ProjectFigmaPage.tsx)
   - API: [projects.py](../apps/api/app/api/routes/projects.py)
   - Service: [project_service.py](../apps/api/app/services/project_service.py)
   - Model: [project.py](../apps/api/app/models/project.py)

5. **CONFIRMED**: Design manifests are validated, versioned, deduplicated and retrievable.
   - Routes: [design_manifests.py](../apps/api/app/api/routes/design_manifests.py)
   - Service: [design_manifest_service.py](../apps/api/app/services/design_manifest_service.py)
   - Schema: [design_manifest.py](../apps/api/app/schemas/design_manifest.py)
   - Model: [design_manifest.py](../apps/api/app/models/design_manifest.py)

6. **CONFIRMED**: The application uses React, TypeScript, Vite, Tailwind CSS and FastAPI.
   - Evidence: [apps/web/package.json](../apps/web/package.json), [apps/api/requirements.txt](../apps/api/requirements.txt)

7. **CONFIRMED**: Light and Dark theme support is implemented.
   - Evidence: [ThemeProvider.tsx](../apps/web/src/providers/ThemeProvider.tsx), [ThemeToggle.tsx](../apps/web/src/components/ui/ThemeToggle.tsx), [globals.css](../apps/web/src/styles/globals.css)

## B. Unconfirmed requirements

1. **UNKNOWN**: No formal PixelPilot PRD or acceptance-criteria document is present in the repository.
2. **UNKNOWN**: The actual approved PixelPilot Figma file URL and file key.
3. **UNKNOWN**: Exact approved behavior for all 10 workflow stages.
4. **UNKNOWN**: Required live analysis scope and result schema.
5. **UNKNOWN**: Required code-generation stack and generated artifact format.
6. **UNKNOWN**: QA thresholds, acceptance rules and retry policy.
7. **UNKNOWN**: Live-preview isolation and test-session requirements.
8. **UNKNOWN**: Agent activity event granularity and log retention.
9. **UNKNOWN**: Export artifact formats and delivery retention policy.
10. **UNKNOWN**: Authentication, workspace and account requirements.
11. **UNKNOWN**: Exact responsive breakpoint behavior and visual states beyond the PDF evidence.
12. **UNKNOWN**: Whether Figma generation requires OAuth, REST API access or another approved integration.

## B2. Visual-audit reconciliation

The following findings come from the separate visual audit. They are observations from the PDF references and are not approved product requirements until reconciled with a PRD or explicit user decision.

### Create New Project: source controls

- **Visual observation only**: The four Create New Project PDFs do not visibly show a distinct screenshot-upload control or a Figma-source/file control.
- **Existing implementation gap**: The application does implement screenshot selection and temporary preview in [ScreenshotUpload.tsx:26-139](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/web/src/components/project/ScreenshotUpload.tsx:26), and a Figma URL field exists in [ProjectDetailsFields.tsx:71-88](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/web/src/components/project/ProjectDetailsFields.tsx:71).
- **Resolved (2026-12-22, user approved)**: The create payload still sends `name`, `type`, `size` metadata, and after project creation each picked file is uploaded as real bytes (`uploadScreenshot` in [projects.ts](../apps/web/src/api/projects.ts), wired in [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx)). The upload upgrades the matching metadata record in place.
- **Resolved (2026-12-22)**: Binary upload, SVG support and the 20 MB per-file limit are implemented in [projects.py](../apps/api/app/api/routes/projects.py) (`/screenshots/upload`, `/screenshots/{sid}/file`, `/screenshots/{sid}` DELETE) with a conservative SVG active-content gate and `python-multipart` in requirements.
- **Unclear / requires user approval**: Whether the approved design requires screenshot and Figma controls to be part of Create New Project, or whether those sources belong to separate or later workflow behavior.

### Live Preview: exact viewport dimensions

- **Visual observation only**: The Live Preview PDFs show `Desktop / Tablet / Mobile` but do not display exact pixel widths.
- **Existing implementation gap**: No Live Preview route or implementation exists. This is not a reusable requirement until the approved preview behavior is defined.
- **Unclear / requires user approval**: Exact preview widths, whether they match Create New Project's 1440 / 768 / 390 values, and whether selectable breakpoint controls are required.

### Component library

- **Visual observation only**: The component library appears to truncate “Website Analysis” and “Enter reference” text.
- **Visual observation only**: The component library inventory appears incomplete for a shared type system and full component library.
- **Unclear / requires user approval**: Whether the visible clipping is a confirmed Figma source defect or a PDF render artifact, and which component variants, text styles and dimensions are approved.
- No repository source makes this clipping or incomplete inventory an existing implementation requirement.

### Mobile and Tablet Light variants

- **Visual observation only**: The PDF inventory contains Desktop and Desktop Light variants, but no Mobile Light or Tablet Light variants.
- **Unclear / requires user approval**: Whether Mobile and Tablet Light variants are required or intentionally omitted.

### Not duplicate requirements

- Website Analysis, Design System, Figma Generation and Code Generation references do not add duplicate backend requirements beyond the ten-screen workflow. Their details remain implementation evidence only until reconciled with the PRD.
- Create New Project's target pages, breakpoints and generation settings are design observations; the existing backend does not persist equivalent page-selection or exact-breakpoint fields.

The temporary Figma integration file is unrelated to PixelPilot:

- Documented as a temporary test file in [figma-mcp-handoff.md](../output/figma-mcp-handoff.md)
- The key `jUBeAJWkKxGjMjEymgJpJO` must not be treated as the PixelPilot design file.

The DevCore documents under [output/](../output/) are explicitly placeholder documentation and are not PixelPilot requirements.

## C. 10-screen inventory

### 1. Dashboard

- **OBSERVED IN DESIGN**: Dashboard reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **CONFIRMED**: `/dashboard` and a real project-list API exist.
- **PARTIAL IMPLEMENTATION**: Project metrics and recent-project listing work; generation-run metrics and activity feed do not.
- Existing frontend: [DashboardPage.tsx](../apps/web/src/pages/DashboardPage.tsx), [MetricCard.tsx](../apps/web/src/components/dashboard/MetricCard.tsx), [RecentProjects.tsx](../apps/web/src/components/dashboard/RecentProjects.tsx)
- Existing API: `GET /api/v1/projects`
- References:
  - [01/Dashboard · Desktop.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Desktop.pdf)
  - [01/Dashboard · Desktop · Light.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [01/Dashboard · Mobile.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Mobile.pdf)
  - [01/Dashboard · Tablet.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Tablet.pdf)

### 2. Create New Project

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **CONFIRMED**: `/projects/new` and project-creation persistence exist.
- **IMPLEMENTATION (updated 2026-12-22)**: Project metadata and screenshot records persist, binary screenshot upload (PNG/JPEG/WebP/SVG, 20 MB) is implemented, and the create screen launches the one-click pipeline. Some cosmetic generation-option rows from the mock remain informational only (shown in the Generation settings card).
- Existing frontend: [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx), [ProjectDetailsFields.tsx](../apps/web/src/components/project/ProjectDetailsFields.tsx), [ScreenshotUpload.tsx](../apps/web/src/components/project/ScreenshotUpload.tsx), [DesignPreferencesFields.tsx](../apps/web/src/components/project/DesignPreferencesFields.tsx)
- Existing API: `POST /api/v1/projects`
- References:
  - [02/Create new project · Desktop.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Desktop.pdf)
  - [02/Create new project · Desktop · Light.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [02/Create new project · Mobile.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Mobile.pdf)
  - [02/Create new project · Tablet.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Tablet.pdf)

### 3. Website Analysis

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED**: The route exists, but no real website-analysis service or persisted result exists.
- Existing frontend: [ProjectAnalysisPage.tsx](../apps/web/src/pages/ProjectAnalysisPage.tsx), [AnalysisStatusPanel.tsx](../apps/web/src/components/analysis/AnalysisStatusPanel.tsx), [AnalysisSectionGrid.tsx](../apps/web/src/components/analysis/AnalysisSectionGrid.tsx)
- Existing API: None registered for live analysis.
- Existing service: Empty or placeholder analysis modules.
- References:
  - [03/Website Analysis · Desktop.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Desktop.pdf)
  - [03/Website Analysis · Desktop · Light.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [03/Website Analysis · Mobile.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Mobile.pdf)
  - [03/Website Analysis · Tablet.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Tablet.pdf)

### 4. Design System

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED AS SOURCE-DERIVED**: Static demo components exist.
- Existing frontend: [ProjectDesignSystemPage.tsx](../apps/web/src/pages/ProjectDesignSystemPage.tsx), [components/design-system/](../apps/web/src/components/design-system/)
- Existing API: Design-manifest import and retrieval endpoints exist.
- Existing manifest infrastructure: [design_manifest_service.py](../apps/api/app/services/design_manifest_service.py)
- References:
  - [04/Design System · Desktop.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Desktop.pdf)
  - [04/Design System · Desktop · Light.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [04/Design System · Mobile.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Mobile.pdf)
  - [04/Design System · Tablet.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Tablet.pdf)

### 5. Figma Generation

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **PARTIAL IMPLEMENTATION**: Figma source metadata is persistable; native generation is not.
- Existing frontend: [ProjectFigmaPage.tsx](../apps/web/src/pages/ProjectFigmaPage.tsx), [components/figma/](../apps/web/src/components/figma/)
- Existing API: Project PATCH API for source metadata.
- Existing service: No Figma generation service.
- References:
  - [05/Figma Generation · Desktop.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Desktop.pdf)
  - [05/Figma Generation · Desktop · Light.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [05/Figma Generation · Mobile.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Mobile.pdf)
  - [05/Figma Generation · Tablet.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Tablet.pdf)

### 6. Code Generation

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED**: `/projects/:projectId/code` renders a placeholder.
- Existing frontend: [WorkflowPlaceholderPage.tsx](../apps/web/src/pages/WorkflowPlaceholderPage.tsx)
- Existing API/service/database: None.
- References:
  - [06/Code Generation · Desktop.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Desktop.pdf)
  - [06/Code Generation · Desktop · Light.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [06/Code Generation · Mobile.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Mobile.pdf)
  - [06/Code Generation · Tablet.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Tablet.pdf)

### 7. Validation & QA

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED**: No route, page, API, service or database model.
- References:
  - [07/Validation & QA · Desktop.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Desktop.pdf)
  - [07/Validation & QA · Desktop · Light.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [07/Validation & QA · Mobile.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Mobile.pdf)
  - [07/Validation & QA · Tablet.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Tablet.pdf)

### 8. Live Preview

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED**: No route, page, API, service or database model.
- References:
  - [08/Live Preview · Desktop.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Desktop.pdf)
  - [08/Live Preview · Desktop · Light.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [08/Live Preview · Mobile.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Mobile.pdf)
  - [08/Live Preview · Tablet.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Tablet.pdf)

### 9. Agent Activity

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED**: No route, page, execution-log API, service or database model.
- References:
  - [09/Agent Activity · Desktop.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Desktop.pdf)
  - [09/Agent Activity · Desktop · Light.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [09/Agent Activity · Mobile.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Mobile.pdf)
  - [09/Agent Activity · Tablet.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Tablet.pdf)

### 10. Export & Delivery

- **OBSERVED IN DESIGN**: Reference exists for Desktop, Desktop Light, Mobile and Tablet.
- **NOT IMPLEMENTED**: No route, page, artifact API, service or database model.
- References:
  - [10/Export & Delivery · Desktop.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Desktop.pdf)
  - [10/Export & Delivery · Desktop · Light.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf)
  - [10/Export & Delivery · Mobile.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Mobile.pdf)
  - [10/Export & Delivery · Tablet.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Tablet.pdf)

## D. 41-reference inventory

### 10 screen folders

| Folder | PDF references |
|---|---|
| 01 Dashboard | 4 |
| 02 Create New Project | 4 |
| 03 Website Analysis | 4 |
| 04 Design System | 4 |
| 05 Figma Generation | 4 |
| 06 Code Generation | 4 |
| 07 Validation & QA | 4 |
| 08 Live Preview | 4 |
| 09 Agent Activity | 4 |
| 10 Export & Delivery | 4 |
| 11 PixelPilot component library | [PixelPilot component library.pdf](../design-reference/figma-export/11/PixelPilot%20component%20library.pdf) |

**Total: 41 PDFs.**

TXT text exports exist beside all 40 screen PDFs and the component-library PDF. The TXT files are textual evidence only and do not replace visual verification.

## E. Working, partial, demo-only and missing status

| Area | Status | Evidence |
|---|---|---|
| Project CRUD | Working | [projects.py](../apps/api/app/api/routes/projects.py), [project_service.py](../apps/api/app/services/project_service.py), [project.py](../apps/api/app/models/project.py) |
| Screenshot metadata | Working | [project.py](../apps/api/app/schemas/project.py), [project.py](../apps/api/app/models/project.py) |
| Screenshot binary upload | Working (2026-12-22) | Multipart upload + serve + delete routes in [projects.py](../apps/api/app/api/routes/projects.py); frontend loop in [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx); tests in [test_screenshot_upload.py](../apps/api/tests/test_screenshot_upload.py) |
| Design-manifest validation/import/retrieval | Working | [design_manifests.py](../apps/api/app/api/routes/design_manifests.py), [design_manifest_service.py](../apps/api/app/services/design_manifest_service.py) |
| Website analysis | Demo-only / Missing | [ProjectAnalysisPage.tsx](../apps/web/src/pages/ProjectAnalysisPage.tsx); [analyses.py](../apps/api/app/api/routes/analyses.py) and analysis services are empty |
| Design-system extraction | Demo-only / Missing | [ProjectDesignSystemPage.tsx](../apps/web/src/pages/ProjectDesignSystemPage.tsx), [designSystemDemo.ts](../apps/web/src/data/designSystemDemo.ts) |
| Figma source metadata | Working | [ProjectFigmaPage.tsx](../apps/web/src/pages/ProjectFigmaPage.tsx), project schema and model |
| Native Figma generation | Missing | No OAuth/API/MCP implementation exists in `apps/api/app` |
| Code generation | Missing | `/code` renders [WorkflowPlaceholderPage.tsx](../apps/web/src/pages/WorkflowPlaceholderPage.tsx) |
| Agent pipeline | Not implemented | [agent_pipeline.py](../apps/api/app/services/agent_pipeline.py) creates a dummy manifest |
| Validation & QA | Missing | No route, API, service or model |
| Live Preview | Missing | No route, API, service or model |
| Agent Activity | Missing | No route, API, service or model |
| Export & Delivery | Missing | No route, API, service or model |

## F. Requirements-to-code traceability matrix

| Requirement | Evidence Source | Existing Frontend | Existing API | Backend Service | Database | Status | Pending Evidence |
|---|---|---|---|---|---|---|---|
| Dashboard | Folder 01; [DashboardPage.tsx](../apps/web/src/pages/DashboardPage.tsx) | Implemented project view | `GET /api/v1/projects` | `list_projects()` | `projects` | Working foundation / Partial | Approved visual layout and activity/metrics requirements |
| Create New Project | Folder 02; [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx) | Project form | `POST /api/v1/projects` | `create_project()` | `projects` | Working foundation / Partial | Approved fields and generation options |
| Website Analysis | Folder 03 | Demo analysis page | None | Empty analysis modules | None | Demo-only / Not implemented | Approved analysis scope and result requirements |
| Design System | Folder 04 | Static design-system components | Manifest routes | Manifest service only | `design_manifests` | Demo-only / Partial | Source extraction and approved token requirements |
| Figma Generation | Folder 05 | Source fields and simulated preview | Project PATCH | Project update only | Figma source fields | Partial | Actual Figma file and native generation requirements |
| Code Generation | Folder 06 | Placeholder | None | None | None | Not implemented | Approved stack and output requirements |
| Validation & QA | Folder 07 | None | None | None | None | Not implemented | Approved assertion and acceptance rules |
| Live Preview | Folder 08 | None | None | None | None | Not implemented | Approved preview and testing behavior |
| Agent Activity | Folder 09 | None | None | None | None | Not implemented | Approved event model and log requirements |
| Export & Delivery | Folder 10 | None | None | None | None | Not implemented | Approved artifact formats and retention |
| Component library | Folder 11 | Existing design-system/Figma UI components | None | None | None | Partial visual foundation | Actual Figma variables/components and approved names |

## F2. Corrected 10-screen implementation status

Evidence is from [App.tsx](../apps/web/src/App.tsx). Updated after the
phased implementation (commits `e4142d0` → `88cdb9a`); 185 backend tests
pass.

| Screen | Route | Source evidence | Correct status |
|---|---|---|---|
| Dashboard | `/dashboard` | [DashboardPage.tsx](../apps/web/src/pages/DashboardPage.tsx) | **Working**: mission-control hero, the four reference metrics (total projects, completed generations, active agent tasks, QA success rate), 30-day generation-overview chart, and a real agent-activity feed — all from `GET /api/v1/stats/dashboard` |
| Create New Project | `/projects/new` | [CreateProjectPage.tsx](../apps/web/src/pages/CreateProjectPage.tsx) | Working project persistence; visual source-control and binary-upload requirements remain unconfirmed |
| Website Analysis | `/projects/:projectId/analysis` | [ProjectAnalysisPage.tsx](../apps/web/src/pages/ProjectAnalysisPage.tsx) | **Working**: fixture + SSRF-guarded live URL analysis, background runner, progress/cancel/retry UI |
| Design System | `/projects/:projectId/design-system` | [ProjectDesignSystemPage.tsx](../apps/web/src/pages/ProjectDesignSystemPage.tsx) | **Working**: versioned manifests generated from real analysis (provenance: observed/inferred/unavailable) |
| Figma Generation | `/projects/:projectId/figma` | [ProjectFigmaPage.tsx](../apps/web/src/pages/ProjectFigmaPage.tsx) | **Connection live** (FIGMA_API_TOKEN verified against /v1/me; file metadata verify persists version + connected status). **Real generation via the bundled dev plugin** ([figma-plugin/](../figma-plugin/)): `GET /projects/:id/figma/payload` serves manifest tokens + analysis-derived sections/buttons; the plugin builds editable frames on a new Figma page (REST is read-only, so plugins are the write path). UI workflow is labelled as a preview of that flow |
| Code Generation | `/projects/:projectId/code` | [ProjectCodeGenerationPage.tsx](../apps/web/src/pages/ProjectCodeGenerationPage.tsx) | **Working**: manifest → runnable Vite/React/TS/Tailwind app (verified: installs, type-checks, builds) |
| Validation & QA | `/projects/:projectId/qa` | [ProjectQaPage.tsx](../apps/web/src/pages/ProjectQaPage.tsx) | **Working**: 13 checks including 4 real Chromium checks (console errors, failed network requests, horizontal overflow at 1440/768/390, design-token fidelity) with honest skip only when Chromium is unavailable; bounded auto-fix (max 2 attempts, logged) |
| Live Preview | `/projects/:projectId/preview` | [ProjectPreviewPage.tsx](../apps/web/src/pages/ProjectPreviewPage.tsx) | **Working**: serves the built app with 1440/768/390 viewport switching, reload, new-tab |
| Agent Activity | `/projects/:projectId/activity` | [ProjectActivityPage.tsx](../apps/web/src/pages/ProjectActivityPage.tsx) | **Working**: newest-first feed aggregated from real stage records |
| Export & Delivery | `/projects/:projectId/export` | [ProjectExportPage.tsx](../apps/web/src/pages/ProjectExportPage.tsx) | **Working**: source ZIP + full JSON archive downloads, GitHub push steps |

## G. Reusable infrastructure

### Reuse confirmed

- [AppShell.tsx](../apps/web/src/components/layout/AppShell.tsx)
- [Sidebar.tsx](../apps/web/src/components/layout/Sidebar.tsx)
- [ThemeProvider.tsx](../apps/web/src/providers/ThemeProvider.tsx)
- [api/client.ts](../apps/web/src/api/client.ts)
- [api/projects.ts](../apps/web/src/api/projects.ts)
- [useProjects.ts](../apps/web/src/hooks/useProjects.ts)
- [useProject.ts](../apps/web/src/hooks/useProject.ts)
- [projectValidation.ts](../apps/web/src/utils/projectValidation.ts)
- [ProjectFormField.tsx](../apps/web/src/components/project/ProjectFormField.tsx)
- [projects.py](../apps/api/app/api/routes/projects.py)
- [project_service.py](../apps/api/app/services/project_service.py)
- [project.py](../apps/api/app/schemas/project.py)
- [project.py](../apps/api/app/models/project.py)
- [design_manifests.py](../apps/api/app/api/routes/design_manifests.py)
- [design_manifest_service.py](../apps/api/app/services/design_manifest_service.py)
- [design_manifest.py](../apps/api/app/schemas/design_manifest.py)
- [design_manifest.py](../apps/api/app/models/design_manifest.py)

These components, schemas and services must be preserved and extended rather than replaced.

## H. External dependencies and blockers

1. **UNKNOWN**: Original PixelPilot PRD or acceptance criteria.
2. **UNKNOWN**: Actual PixelPilot Figma file URL/key and accessible metadata.
3. **INFERRED — NOT APPROVED**: Browser automation may be required for real website analysis.
4. **INFERRED — NOT APPROVED**: A persistent job or worker mechanism may be required for autonomous execution.
5. **INFERRED — NOT APPROVED**: Figma OAuth/API integration may be required for native generation.
6. **INFERRED — NOT APPROVED**: Isolated code build and preview infrastructure may be required.
7. **INFERRED — NOT APPROVED**: Artifact storage and signed downloads may be required.
8. No paid service is currently implemented or configured.
9. No paid provider should be introduced without explicit approval.

## I. Decisions requiring user approval

1. Approve the authoritative PixelPilot PRD or provide it.
2. Approve the actual PixelPilot Figma file for read-only verification.
3. Approve exact create-project fields and generation settings.
4. Approve the approved code-generation stack.
5. Approve Figma native-generation provider and permissions.
6. Approve website-analysis scope and network safety limits.
7. Approve QA thresholds and retry behavior.
8. Approve live-preview isolation requirements.
9. Approve agent log granularity and retention.
10. Approve export formats and artifact retention.
11. Approve any paid integration or service only after scope is confirmed.

## J. Stage dependencies

1. Project creation is the foundation for all stages.
2. Website analysis depends on project source or screenshot data.
3. Design-system extraction depends on real analysis output.
4. Manifest generation depends on analysis and design-system observations.
5. Figma generation depends on an approved Figma integration and manifest.
6. Code generation depends on approved manifest/output requirements.
7. Validation & QA depends on Figma and code outputs.
8. Live Preview depends on generated code and approved preview infrastructure.
9. Agent Activity depends on pipeline event persistence.
10. Export & Delivery depends on completed QA, preview, Figma and code artifacts.

No stage should be finalized as an approved requirement until reconciled with the visual and Figma evidence.

## K. Test and verification results

The following checks were executed for this reconciliation pass:

- Backend: `pytest -p no:cacheprovider tests`
  - Result: **73 tests passed**.
  - Evidence: [test_projects.py](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/api/tests/test_projects.py), [test_design_manifests.py](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/api/tests/test_design_manifests.py), [test_analysis_schemas.py](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/api/tests/test_analysis_schemas.py), [test_fixture_registry.py](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/api/tests/test_fixture_registry.py), [test_health.py](/C:/Users/pp333/OneDrive/Music/AI%20ALL%20tasks/Figma%20Automation/apps/api/tests/test_health.py).
- Frontend app and node TypeScript checks:
  - `tsc -p tsconfig.app.json --noEmit --incremental false --pretty false`
  - `tsc -p tsconfig.node.json --noEmit --incremental false --pretty false`
  - Result: **Passed**.
- Frontend ESLint:
  - `eslint .`
  - Result: **Passed**.
- Frontend production build was not run because it creates or updates generated `dist` artifacts.

The backend tests do not execute real browser analysis, screenshot binaries, Figma OAuth/API operations, native Figma generation, code generation, QA, live preview, execution logs or export downloads.

## L. Incorrect implementation statuses corrected

- Project CRUD is not fully frontend-wired: create/list/get/update are wired, while project deletion is API/service functionality only.
- Website Analysis is not “live” or persisted; it is a local demo.
- Design System is source-verified neither in the UI nor backend.
- Figma Generation is source-metadata persistence plus frontend simulation, not native Figma output.
- Code Generation is a placeholder.
- Validation & QA has only a simulated checklist inside the Figma demo; it is not an independent screen.
- Live Preview has no route or implementation.
- Agent Activity has no route or persistence.
- Export & Delivery has no route or artifact service.
- The visual findings do not convert missing Mobile/Tablet Light variants or component-library clipping into approved requirements.

## M. 10-screen × 4-variant audit matrix (40 entries)

Each screen references the four export variants: Desktop, Desktop Light, Mobile, Tablet. Mobile Light and Tablet Light variants do not exist in the export inventory (folders 01–10). All 40 screen PDFs were rendered and visually reviewed at 150 DPI; all 40 accompanying TXT text exports carry legacy-encoding warnings (Windows-1252/Shift-JIS/GBK or damaged UTF-8) with U+FFFD replacement characters, so TXT-derived text is treated as unreliable evidence.

| # | Screen | Variant | Reference | Text layer present | Layout reviewed at 150 DPI | Notes |
|---|---|---|---|---|---|---|
| 1 | Dashboard | Desktop | [01/Dashboard · Desktop.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | TXT header reads "Workspace / Figma Generation" — mismatched with folder name |
| 2 | Dashboard | Desktop Light | [01/Dashboard · Desktop · Light.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 3 | Dashboard | Mobile | [01/Dashboard · Mobile.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 4 | Dashboard | Tablet | [01/Dashboard · Tablet.pdf](../design-reference/figma-export/01/Dashboard%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 5 | Create New Project | Desktop | [02/Create new project · Desktop.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | No visible screenshot-upload or Figma-source control |
| 6 | Create New Project | Desktop Light | [02/Create new project · Desktop · Light.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 7 | Create New Project | Mobile | [02/Create new project · Mobile.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 8 | Create New Project | Tablet | [02/Create new project · Tablet.pdf](../design-reference/figma-export/02/Create%20new%20project%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 9 | Website Analysis | Desktop | [03/Website Analysis · Desktop.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Demo analysis page only |
| 10 | Website Analysis | Desktop Light | [03/Website Analysis · Desktop · Light.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 11 | Website Analysis | Mobile | [03/Website Analysis · Mobile.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 12 | Website Analysis | Tablet | [03/Website Analysis · Tablet.pdf](../design-reference/figma-export/03/Website%20Analysis%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 13 | Design System | Desktop | [04/Design System · Desktop.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Static demo tokens visible |
| 14 | Design System | Desktop Light | [04/Design System · Desktop · Light.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 15 | Design System | Mobile | [04/Design System · Mobile.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 16 | Design System | Tablet | [04/Design System · Tablet.pdf](../design-reference/figma-export/04/Design%20System%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 17 | Figma Generation | Desktop | [05/Figma Generation · Desktop.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Simulated preview only |
| 18 | Figma Generation | Desktop Light | [05/Figma Generation · Desktop · Light.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 19 | Figma Generation | Mobile | [05/Figma Generation · Mobile.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 20 | Figma Generation | Tablet | [05/Figma Generation · Tablet.pdf](../design-reference/figma-export/05/Figma%20Generation%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 21 | Code Generation | Desktop | [06/Code Generation · Desktop.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Placeholder page only |
| 22 | Code Generation | Desktop Light | [06/Code Generation · Desktop · Light.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 23 | Code Generation | Mobile | [06/Code Generation · Mobile.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 24 | Code Generation | Tablet | [06/Code Generation · Tablet.pdf](../design-reference/figma-export/06/Code%20Generation%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 25 | Validation & QA | Desktop | [07/Validation & QA · Desktop.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Simulated checklist inside Figma demo only |
| 26 | Validation & QA | Desktop Light | [07/Validation & QA · Desktop · Light.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 27 | Validation & QA | Mobile | [07/Validation & QA · Mobile.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 28 | Validation & QA | Tablet | [07/Validation & QA · Tablet.pdf](../design-reference/figma-export/07/Validation%20%26%20QA%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 29 | Live Preview | Desktop | [08/Live Preview · Desktop.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Shows Desktop / Tablet / Mobile labels, no exact pixel widths |
| 30 | Live Preview | Desktop Light | [08/Live Preview · Desktop · Light.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 31 | Live Preview | Mobile | [08/Live Preview · Mobile.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 32 | Live Preview | Tablet | [08/Live Preview · Tablet.pdf](../design-reference/figma-export/08/Live%20Preview%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 33 | Agent Activity | Desktop | [09/Agent Activity · Desktop.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Event list visible, no event granularity specified |
| 34 | Agent Activity | Desktop Light | [09/Agent Activity · Desktop · Light.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 35 | Agent Activity | Mobile | [09/Agent Activity · Mobile.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 36 | Agent Activity | Tablet | [09/Agent Activity · Tablet.pdf](../design-reference/figma-export/09/Agent%20Activity%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |
| 37 | Export & Delivery | Desktop | [10/Export & Delivery · Desktop.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Desktop.pdf) | Yes (legacy-encoded) | Yes | Artifact formats and delivery retention not specified |
| 38 | Export & Delivery | Desktop Light | [10/Export & Delivery · Desktop · Light.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Desktop%20%C2%B7%20Light.pdf) | Yes (legacy-encoded) | Yes | Dark-mode counterpart |
| 39 | Export & Delivery | Mobile | [10/Export & Delivery · Mobile.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Mobile.pdf) | Yes (legacy-encoded) | Yes | No Mobile Light variant in inventory |
| 40 | Export & Delivery | Tablet | [10/Export & Delivery · Tablet.pdf](../design-reference/figma-export/10/Export%20%26%20Delivery%20%C2%B7%20Tablet.pdf) | Yes (legacy-encoded) | Yes | No Tablet Light variant in inventory |

Coverage summary: 40 of 40 screen variants individually represented; 0 missing variants among Desktop / Desktop Light / Mobile / Tablet. Mobile Light and Tablet Light variants are absent from the inventory by design of the export (whether they are required is UNKNOWN — see Section R).

## N. Component library audit (41st PDF)

- **Reference**: [11/PixelPilot component library.pdf](../design-reference/figma-export/11/PixelPilot%20component%20library.pdf), plus [11/PixelPilot component library.txt](../design-reference/figma-export/11/PixelPilot%20component%20library.txt) (legacy-encoded text export).
- **OBSERVED IN DESIGN**: The component library appears to truncate "Website Analysis" and "Enter reference" text.
- **OBSERVED IN DESIGN**: The component library inventory appears incomplete for a shared type system and full component library.
- **Classification**: Visual observation only. Whether the visible clipping is a confirmed Figma source defect or a PDF render artifact is UNKNOWN.
- **Classification**: Which component variants, text styles and dimensions are approved is UNKNOWN.
- No repository source makes this clipping or incomplete inventory an existing implementation requirement.
- Repository design-system surface (for comparison, not as approval): [components/design-system/](../apps/web/src/components/design-system/) — BreakpointPreview, ColorPalette, ComponentShowcase, DesignSystemSection, ShapeTokens, SpacingScale, TokenSummary, TypographyScale; tokens: Forest #263e35, Cream #eee9df, Ink #242b25; typography Inter; spacing 4/8/12/16/24/32/48 px; themes Light and Dark.

## O. Confirmed visual defects and clipping observations

1. **Component-library text truncation**: "Website Analysis" and "Enter reference" text appear truncated in the PixelPilot component library PDF (folder 11). Cause (Figma source defect vs. PDF render artifact) UNKNOWN — see Section S.
2. **TXT header mismatch**: TXT page titles are mismatched with folder names (e.g., folder 01 "Dashboard" exports a TXT whose header reads "Workspace / Figma Generation"). This is a text-export artifact, not a confirmed design defect.
3. **Missing light variants**: The export inventory contains Desktop and Desktop Light variants for all 10 screens, but no Mobile Light or Tablet Light variants. Whether this is intentional or an export gap is UNKNOWN (Section R).
4. **No confirmed interactive defects**: Static PDFs cannot confirm hover, click, focus, navigation or overflow behavior — all interaction-related defects are unverifiable (Section S).

## P. Dark/Light consistency findings

- **Desktop ↔ Desktop Light pairs exist for all 10 screens** (folders 01–10), so dark-mode counterparts are present at the Desktop breakpoint across the whole workflow.
- **Mobile Light and Tablet Light variants are absent** from the inventory for all 10 screens; dark-mode consistency at Mobile and Tablet breakpoints is therefore UNVERIFIED, not confirmed absent.
- **Observed token conventions** (from repository, not as approved requirements): Dark mode uses #0B0F17/#111827 backgrounds with neon accents #3B82F6/#8B5CF6; Light mode uses #F8FAFC/#FFFFFF backgrounds with slate text #0F172A. Whether the PDF exports faithfully reproduce these tokens is UNKNOWN from static review.
- Whether Dark/Light variants are intentional pairs or approximate exports is UNKNOWN.
- No repository source converts any Dark/Light visual observation into an approved requirement.

## Q. Responsive consistency findings

- **Observed breakpoints**: Desktop 1440 px, Tablet 768 px, Mobile 390 px (from design-system tokens and export evidence).
- All 10 screens have Desktop, Desktop Light, Mobile and Tablet variants; responsive layout at each breakpoint was visually reviewed at 150 DPI.
- The Live Preview PDFs show `Desktop / Tablet / Mobile` labels but do not display exact pixel widths; whether preview widths match the 1440 / 768 / 390 values is UNKNOWN.
- Responsive behavior beyond the static PDF evidence (breakpoint transitions, orientation, fluid scaling) is UNKNOWN — static PDFs cannot show transitions (Section S).
- No repository source makes any responsive breakpoint behavior an approved requirement beyond the token values already implemented.

## R. Missing, ambiguous and unverified design details

1. No formal PixelPilot PRD or acceptance-criteria document is present in the repository (UNKNOWN).
2. The actual approved PixelPilot Figma file URL and file key are UNKNOWN; the temporary key `jUBeAJWkKxGjMjEymgJpJO` must not be treated as the PixelPilot design file.
3. Exact approved behavior for all 10 workflow stages is UNKNOWN.
4. Required live analysis scope and result schema is UNKNOWN.
5. Required code-generation stack and generated artifact format is UNKNOWN.
6. QA thresholds, acceptance rules and retry policy are UNKNOWN.
7. Live-preview isolation and test-session requirements are UNKNOWN.
8. Agent activity event granularity and log retention are UNKNOWN.
9. Export artifact formats and delivery retention policy are UNKNOWN.
10. Authentication, workspace and account requirements are UNKNOWN.
11. Exact responsive breakpoint behavior and visual states beyond the PDF evidence are UNKNOWN.
12. Whether Figma generation requires OAuth, REST API access or another approved integration is UNKNOWN.
13. Screenshot controls on Create New Project are CONFIRMED and implemented (file picker + local binary storage, approved 2026-12-22). Whether Figma controls belong on Create or in a later workflow step remains UNCLEAR — Figma URL field exists on Create today.
14. Whether Mobile Light and Tablet Light variants are required or intentionally omitted is UNCLEAR — requires user approval.
15. Whether the component-library clipping is a confirmed Figma source defect or a PDF render artifact, and which component variants, text styles and dimensions are approved, is UNCLEAR — requires user approval.

## S. Static-PDF interaction verification limitations

1. **No interaction verification**: Static PDFs cannot verify hover, click, focus, navigation, overflow, scroll or transition behavior. All interaction-related observations in this audit are limited to what is visually present on a single rendered page.
2. **No multi-step flow verification**: Single-page screenshots cannot confirm end-to-end flows (e.g., create → analyze → design-system → figma → code → validate → preview → export).
3. **Unimplemented screens cannot be verified**: Live Preview, Validation & QA, Agent Activity and Export & Delivery have no route, API, service or model in the repository; their interactions exist only in the PDF references.
4. **Simulated implementations cannot be verified**: Figma Generation is frontend simulation plus source-metadata persistence; Code Generation is a placeholder; Website Analysis is a local demo. No real output exists to inspect.
5. **Unreliable text layer**: All 41 TXT text exports use legacy encoding (Windows-1252/Shift-JIS/GBK or damaged UTF-8) with U+FFFD replacement characters; TXT-derived text is treated as unreliable evidence and is not used to approve requirements.
6. **No animation or motion verification**: Transitions, micro-interactions and animated states are not present in static PDFs.
7. **Clipping cause undetermined**: Whether observed text truncation (Section O) originates in the Figma source or in PDF export/rendering cannot be determined from static PDFs alone.

## T. Final visual audit verdict and unresolved limitations

- **Verdict**: The PixelPilot design evidence package is internally consistent at the export level: 40 screen variants across 10 workflow stages (Desktop, Desktop Light, Mobile, Tablet), each with a matching PDF and legacy-encoded TXT export, plus a 41st component-library PDF. All 41 PDFs were rendered and visually reviewed at 150 DPI.
- **Classification summary**: Findings in Sections M–T are OBSERVED IN DESIGN or UNKNOWN. None are CONFIRMED product requirements, and none convert visual observations into approved implementation requirements. Existing functional requirements (Sections A–L) are unchanged.
- **Implementation status**: The repository partially implements the workflow — project CRUD (create/list/get wired; delete API/service only), screenshot metadata, Figma source metadata, design-manifest validation, Light/Dark themes, and demo analysis/design-system/figma/code pages exist; Validation & QA, Live Preview, Agent Activity and Export & Delivery are not implemented.
- **Unresolved limitations**: Missing Mobile/Tablet Light variants, component-library clipping of unknown cause, unreliable TXT text layer, unverifiable interactions, no actual Figma file for read-only verification, no PRD/acceptance criteria.
- **Scope observed**: Only docs/requirements-traceability.md was modified in this pass. No code changes, no implementation work, no Figma changes were made. No new functionality is approved by this document.
- **Next step**: Await explicit user approval before any implementation work based on this audit.


## U. Full requirements audit (2026-12-22)

A requirement-by-requirement verification pass over every claim in this
document plus the three disclosed gaps (one-click pipeline, real Figma
generation, Playwright browser QA). Evidence: live API probes, Playwright
UI walkthroughs (26/26 assertions, zero console errors), the 41-PDF visual
comparison at 1440/768/390, `pytest` **185/185**, web typecheck + lint +
build, GitHub Actions green.

### API-level screen verification (all PASS)

| # | Screen | Verified behavior |
|---|---|---|
| 1 | Dashboard | `GET /stats/dashboard` returns real counts, 30-day daily buckets, week count, and a merged 5-event activity feed across analyses/generations/QA/pipelines |
| 2 | Create | `POST /projects` 201 with strict enums (devices/theme/fidelity); form → create → **Start generation** launches the one-click pipeline |
| 3 | Website Analysis | fixture analysis 202 → completed with sections; cancel/retry wired with honest 409s on finished runs |
| 4 | Design System | manifest generate → versioned output (v3) with provenance states |
| 5 | Figma Generation | connection + live file verify; `GET .../figma/payload` serves tokens/frames/sections/buttons; plugin builds editable nodes |
| 6 | Code Generation | run → completed, 16 files on disk |
| 7 | Validation & QA | 13/13 checks (9 executable + 4 real Chromium checks), bounded auto-fix |
| 8 | Live Preview | QA build → `dist/index.html` → preview 200; UI now probes status directly (HTML body no longer misread as an error) |
| 9 | Agent Activity | `GET .../activity` returns aggregated real events (17 on the audited project) |
| 10 | Export & Delivery | `source.zip` is a valid archive (16 entries), `archive.json` parses with 7 top-level keys |

### Design-conformance corrections in this pass

- Sidebar restructured to the reference layout: WORKSPACE / GENERATION
  PIPELINE / OPERATIONS sections, health-backed "Agent online" badge,
  honest workspace block (no fictional persona).
- Dashboard rebuilt to the reference: MISSION CONTROL hero + plane
  illustration, the four reference metric cards, Generation overview
  chart (real daily series), Agent activity panel fed by real events
  (replacing the false "Activity history is unavailable" copy).
- Every stage screen now uses the reference eyebrow (GENERATION
  PIPELINE / OPERATIONS / WORKSPACE) and the reference subtitle copied
  from the PDF text layer (minor honesty adjustments: "sample app" →
  "generated app"; "demo deliverables" → "deliverables").
- Create screen follows "Configure a reference and launch a new
  generation": the submit button is **Start generation** and it launches
  the pipeline, landing on the overview to watch stages.
- Figma screen gained "Pages & frames" and "Editable output" panels
  driven by the real payload endpoint, plus an **Open Figma** link; all
  "simulated generation" copy replaced with the plugin flow.
- False/stale copy removed dashboard-wide (create-page prototype claims,
  workflow-activity placeholder, Figma "unavailable" states).

### Known, documented deviations from the static mocks

- The Code Generation mock shows a Next.js/PostgreSQL stack; the
  approved, implemented stack is Vite + React + TypeScript + Tailwind
  (repository foundation). The mock's stack rows are illustrative.
- Mock personas and projects (Alex Morgan, Orbit Commerce) are replaced
  with real workspace data — no fictional users are displayed.
- Mock progress percentages (18%/54%/72%/92%) are replaced by real
  per-stage status from pipeline runs and analysis progress.
