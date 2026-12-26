# PixelPilot — Master Task Progress

Master prompt: `MASTER_PROMPT.md` (uploaded). Definition of done: *"I give a
website name or reference. The agent generates a Figma design and its code,
fully automated, with realistic numbers, all validations and checklists
checked, in a well-formatted Figma."*

Rules: commit after each item only when its tests pass; never invent content,
never fake a pass, never lower thresholds or delete tests; never commit
secrets, `apps/api/data/`, `PixelPilot-AI/` or patch files; do not push.

## Environment notes (this sandbox)

- Branch `arena/4179941d-pixelpilot-ai` from `main` @ `4ce213f`. No
  merge/revert/rebase in progress at start (verified).
- Outbound network from bash is restricted to github.com / npm / pypi.
  Arbitrary sites (stripe.com, example.com) are unreachable from bash;
  `github.com` IS reachable and is used as the live empirical target.
- Playwright Chromium download (Azure CDN) is blocked and no system Chromium
  exists in this sandbox, so browser-based capture/QA cannot run here.
  Fetch-based analysis, manifest, code generation and all mocked tests can.
  Browser-dependent behaviour is covered by the existing test suite (which
  mocks Playwright) and must be re-verified on the user's machine.

## Checklist

- [x] 1. Fix errors first — backend/web/plugin tests, typecheck, lint,
      build, `node --check figma-plugin/code.js`; start API+web, run the
      full agent once, fix every real error.
- [x] 2. Name and URL input — run the agent with a website name and with a
      URL; show the resolved URL.
- [x] 3. Code — generated React matches the captured website at
      1440/768/390; improve visual match, mobile first (last:
      82.9 / 82.7 / 75.7), toward 85+. (Implemented + unit-tested;
      empirical re-score needs Chromium — see log.)
- [x] 4. Figma (`buildLayout`) — clear layer names, components + instances
      for blocks that really repeat, colour variables, text styles, images,
      Auto Layout where the source uses flexbox without moving elements.
- [x] 5. Figma tests — test `buildLayout` with a mock `figma` object.
- [x] 6. Validation — web UI and exported report show every
      design-validation check with status and reason.
- [x] 7. Screenshot reference — use a vision model only if already
      configured; otherwise show "not supported yet". (None configured —
      honest notice implemented.)
- [x] 8. README — run steps and limitations.

## Log

- Setup: created `apps/api/.venv`, installed `requirements.txt`; ran
  `npm ci` in `apps/web`. Playwright browser download blocked (see above).
- Item 1 (done): backend 275 passed (incl. 1 new test), web 31 passed,
  plugin 5 passed, `node --check` OK, typecheck/lint/build clean. Started
  API+web, ran the full agent (name `github`): analysis → manifest v1 →
  16 files → QA 9 passed / 4 skipped (browser unavailable). Delivery
  validation failed 3 checks, all traced to sandbox limits, not code:
  typography + payload tokens (proxy blocks
  `github.githubassets.com`, so linked CSS is honestly "unavailable")
  and visual match (no Chromium binary). No tracebacks in server logs.
  One genuine fix: `/health` lived only at the root, unreachable behind
  the `/api` proxy, so the sidebar probed the projects list instead.
  Mounted health under `/api/v1` too (`app/api/router.py`), pointed the
  sidebar probe at `/api/v1/health`, added
  `test_health_is_also_available_under_api_v1`. Verified live directly
  and through the Vite proxy.
- Item 2 (done): name run `github` → resolved `https://github.com`;
  URL run `https://github.com/` → canonical `https://github.com`
  (trailing slash stripped). Both pipelines completed all 4 stages.
  Agent page already displayed the resolved URL in every phase; added an
  explicit "Resolved website:" label (running header + both completion
  meta lines).
- Item 3 (implemented; score re-measurement blocked on missing browser):
  `write_react` already emitted per-viewport captured styles, but two
  fidelity gaps hurt smaller widths most. (a) Pseudo-elements were
  dropped entirely — capture now records computed `::before`/`::after`
  styles (content-bearing only) and the generator emits them through the
  same responsive delta machinery, including an explicit `content:none`
  revert at widths where the pseudo-element disappears. (b) Full-bleed
  containers froze their captured px width, leaving gaps at any width
  between breakpoints — widths within 8% of the captured viewport now
  emit `width:100%`, while genuinely overflowing elements keep px.
  Added `tests/test_layout_engine.py` (first coverage for this module):
  responsive blocks, fluid vs fixed widths, pseudo rules + mobile
  delta, mobile display toggle, asset copying, Figma conversion.
  Verified end-to-end: injected a synthetic capture into a real project,
  regenerated via the API and `npm run build` succeeded. No browser
  exists in this sandbox, so the 82.9/82.7/75.7 scores cannot be
  re-measured here — re-run QA on the user's machine (with Chromium) to
  confirm movement toward 85+. Backend suite: 281 passed.
- Item 4 (done): found and fixed a dead-code bug — the backend Figma
  converter never sent captured `style`, so plugin Auto Layout never
  triggered on captured layouts. Backend now passes a flex/padding style
  subset per frame plus text `lineHeight`/`letterSpacing`.
  `applyAutoLayout` now keys off `display:flex` only (computed
  `flex-direction` exists everywhere). Layer names are descriptive
  (landmark/role + content snippet, unique-ified per parent), e.g.
  `Button · Sign in`, `Card · Pro`, `H1 · Build things`. Repeat
  detection is by structural signature (tags + text-leaf shape, ignoring
  text/geometry, subtree ≤60 nodes): first occurrence becomes a
  component, later ones instances with per-instance text overrides and
  captured size reapplied. Colour variables take semantic token names
  (`brand`, `background`, …) when the hex matches a manifest token,
  else `color/<hex>`. Text nodes now apply line-height/letter-spacing
  and carry their text as the layer name. Plugin tests still 5/5;
  backend 282 passed.
- Item 5 (done): extended the mock `figma` in `code.test.mjs` (variable
  collections/creation/binding, text styles, image creation + base64
  decode, SVG node creation, instance subtree cloning) and added four
  `buildLayout` tests over a synthetic captured-layout payload:
  Auto Layout applied to flex frames without moving captured positions;
  semantic colour variables (`brand`), text styles and line-height,
  IMAGE paint; structural instancing (3 cards → 1 master + 2 instances)
  with per-instance text overrides; descriptive layer names. Writing
  these tests exposed several lost edits in `code.js` from Item 4
  (missing declarations, repeat-detection block, report counter, paint
  variable naming) — all restored, verified present in the amended
  Item 4 commit, and now locked in by the tests. Plugin suite: 9/9.
- Item 6 (done): extracted the Agent page's validation table into
  `components/validation/ValidationTable.tsx` (every check with icon,
  label, reason and status badge) and now also render it on the Export
  page with honest loading/unavailable states. `archive.json` embeds
  the full `design_validation` report (agent.zip already carried
  `reports/validation.json` + `VALIDATION.md`). Verified live: archive
  for the GitHub project contains all checks, each with a reason.
  Tests: backend export assertion extended; new `ValidationTable` and
  `ProjectExportPage` web tests (web 34 passed, backend 282 passed).
- Item 7 (done): audited — no vision model is configured anywhere (no
  LLM/vision keys or calls; only `FIGMA_API_TOKEN`). Screenshot-only
  projects previously auto-ran the demo fixture pipeline, presenting
  invented content as if derived from the screenshots. Now: the create
  page only auto-starts the pipeline when a website URL is present,
  shows an explicit amber "Screenshot-reference analysis is not
  supported yet — no vision model is configured" notice for
  screenshot-only projects, and the upload guidance says the same.
  Backend 422/409 guards for live mode without a URL now append the
  same honest sentence for screenshot-bearing projects. Tests:
  `CreateProjectPage` web test (notice shown, no `/pipeline` call;
  URL path still auto-starts live), backend message assertions.
  Web 36 passed; backend analyses+pipeline 18 passed.
- Item 8 (done): README refreshed — correct test counts/commands
  (backend 282, web 36, plugin 9), `/agents/run` stage row, venv-based
  quick start + VS Code tasks, and a new **Limitations** section
  (desktop-plugin requirement, no screenshot/vision analysis, captured
  React caveats incl. web fonts, Chromium/internet needs, delivery
  thresholds, `SSL_CERT_FILE` note). Full gate before commit: backend
  282 passed, web typecheck/lint/test/build clean (36 passed), plugin
  9/9, `node --check` OK.
- Session 2 re-verification (MASTER_PROMPT re-sent): git state clean on
  `arena/4179941d-pixelpilot-ai` (no merge/revert in progress). Re-ran
  everything from scratch: backend 282 passed, web 36 passed +
  typecheck/lint/build clean, plugin 9/9, `node --check` OK. Restarted
  API with current code, ran the full agent twice (name `github` and
  URL `https://github.com/`) — both resolved to `https://github.com`,
  all 4 stages completed, QA 9 passed / 0 failed / 4 skipped, no
  tracebacks. Delivery still fails only the 3 sandbox-caused checks
  (linked-CSS host blocked by egress proxy; no Chromium binary —
  Playwright CDN unreachable), each reported honestly with reasons.
  Archive.json re-verified to embed all 13 validation checks.
  One real gap found and fixed: the "Resolved website:" label existed
  only in the running header; added to both completion meta-lines
  (failed + done sections) — web tests still 36 passed.
- Follow-up (portfolio SPA, project d7a4d569… on the user's machine):
  JS-rendered pages (React/Vite shells) analysed to **0 sections**
  because sections came only from the static pre-JS HTML parse, while
  the browser pass merged colors/typography but never content. Fix:
  the browser pass now waits for network-idle (best-effort) and
  captures the rendered DOM (`page.content()`, capped at 2 MB);
  `build_analysis_payload` re-parses it with the same `WebsiteParser`
  and adopts sections/navigation/buttons/components/forms **only
  where the static parse found none**, disclosed via a
  `rendered_dom_used` warning (provenance: observed). Static pages are
  untouched (GitHub regression: still 29 sections, no adoption).
  Reproduction with an equivalent JS shell: pre-fix 0 sections and
  failed validation (color_tokens, typography, frame_dimensions,
  payload_tokens); post-fix sections/navigation/buttons present and
  those checks pass. 3 new tests (shell stays honestly empty without
  browser DOM; shell + rendered DOM yields sections; rendered DOM
  never overrides non-empty static content). Backend 285 passed.
  Live re-run of the Vercel URL from the sandbox still stops at the
  egress proxy (TLS EOF on fetch) — on a machine with internet +
  Chromium the rendered-DOM path now supplies the sections.
- Session 3 fresh verification (2026-12-26, "do not trust old reports"):
  Step 0 checked — no `screenshot-feature.patch` is attached (uploads
  contain only `MASTER_PROMPT.md`; the unrelated Arena `coding.patch`
  has no `screenshot_reference`), and
  `apps/api/app/services/screenshot_reference.py` is absent, so nothing
  was applied; screenshot reference stays honestly "not supported yet".
  Suites re-run from scratch: backend **285 passed**, web **36 passed**
  + typecheck/lint/build clean, plugin **9/9** + `node --check` OK.
  Chromium install re-attempted and **blocked exactly**: download of
  Chrome for Testing 153.0.8010.12 (playwright chromium v1243) from
  `cdn.playwright.dev` fails `ECONNRESET` (sandbox egress allowlist).
  Live API+web runs re-driven through the real endpoints: name
  `github` and URL `https://github.com/` both resolve to
  `https://github.com`, 29 sections, all 4 stages completed, QA
  9 passed/0 failed/4 skipped; manual New Project flow (valid enums)
  201 + pipeline 202 → completed; all 14 web routes serve; downloads
  verified (source.zip 24,667 B, agent.zip 31,046 B, archive.json
  embeds `design_validation`); API logs scanned — no tracebacks.
  Delivery at 1440/768/390: `frame_dimensions` passes (12 sections at
  each width); the 3 failures are sandbox-caused, reported honestly:
  `typography` + `payload_tokens` (linked-CSS host
  `github.githubassets.com` unreachable, curl 000; analyzer log
  `css_sheets=0/31`) and `visual_match` (no Chromium binary →
  template fallback). Portfolio URL live re-run still stops at
  egress: analysis `ConnectError: TLS/SSL connection has been closed
  (EOF)` (curl 000) — the rendered-DOM fix itself is covered by the
  3 unit tests and needs internet+Chromium on the user's machine.
  Added opt-in real-UI Playwright tests
  (`apps/api/tests/test_ui_playwright.py`: Agent name run, New Project,
  every project page + export download, console/page/request error
  collection) — gated by `PIXELPILOT_E2E_UI=1`, skip with explicit
  reason when Chromium/servers are absent. README updated.
