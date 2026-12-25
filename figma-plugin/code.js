/**
 * PixelPilot Import — Figma Desktop development plugin.
 *
 * Figma's REST API is read-only, so real file generation runs inside Figma
 * Desktop through this plugin: it fetches
 *   GET /api/v1/projects/{id}/figma/payload
 * validates the payload schema, creates a new uniquely named page (never
 * modifying or deleting existing user pages), builds editable native Figma
 * nodes (Desktop 1440px, Tablet 768px, Mobile 390px frames, sections,
 * typography specimens, colour token swatches, and reusable button
 * components/instances with Auto Layout), and reports the actual result back
 * to the plugin UI and (best-effort) POST /api/v1/projects/{id}/figma/report.
 */

const DEFAULT_BASE = "http://localhost:8000";
const EXPECTED_SCHEMA = "pixelpilot.figma-payload/1";
const FETCH_TIMEOUT_MS = 15000;
const BRIDGE_KEY = "pixelpilot_bridge_key";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL_BASE_RE = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;

const UI_HTML = `
<div style="font-family: Inter, system-ui, sans-serif; padding: 14px; background: #0b1220; color: #e2e8f0; min-height: 100%; box-sizing: border-box;">
  <div style="font-size: 13px; font-weight: 700; margin-bottom: 4px;">PixelPilot Import</div>
  <div style="font-size: 11px; color: #94a3b8; margin-bottom: 10px; line-height: 1.4;">
    Fetches your project's manifest payload and creates editable native frames on a new page in this Figma file.
  </div>
  <label for="pid" style="font-size: 11px; color: #cbd5e1;">Project ID (UUID)</label>
  <input id="pid" type="text" placeholder="e.g. 22cec8c0-64db-400b-8a45-..."
    style="width: 100%; box-sizing: border-box; margin: 4px 0 8px; padding: 7px 8px; border-radius: 6px; border: 1px solid #334155; background: #111827; color: #e2e8f0; font-size: 12px;" />
  <label for="base" style="font-size: 11px; color: #cbd5e1;">Backend API base (local only)</label>
  <input id="base" type="text" value="${DEFAULT_BASE}"
    style="width: 100%; box-sizing: border-box; margin: 4px 0 10px; padding: 7px 8px; border-radius: 6px; border: 1px solid #334155; background: #111827; color: #e2e8f0; font-size: 12px;" />
  <button id="go"
    style="width: 100%; padding: 9px; border: 0; border-radius: 6px; background: #2563eb; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer;">
    Fetch payload &amp; build frames
  </button>
  <div style="display: flex; align-items: center; gap: 6px; margin-top: 10px;">
    <input id="auto" type="checkbox" style="accent-color: #2563eb;" />
    <label for="auto" style="font-size: 11px; color: #94a3b8; cursor: pointer;">
      Auto-render validated projects (bridge)
    </label>
  </div>
  <div id="status" style="margin-top: 8px; font-size: 11px; color: #94a3b8;">Ready</div>
  <div id="autostatus" style="margin-top: 4px; font-size: 11px; color: #64748b;">Auto: off</div>
  <div id="err" style="display: none; margin-top: 8px; padding: 8px; border-radius: 6px; background: #3b1219; border: 1px solid #7f1d1d; font-size: 11px; color: #fecaca; white-space: pre-wrap;"></div>
  <div id="report" style="display: none; margin-top: 8px; padding: 8px; border-radius: 6px; background: #0f291e; border: 1px solid #166534; font-size: 11px; color: #bbf7d0; white-space: pre-wrap;"></div>
  <script>
    var goBtn = document.getElementById("go");
    var errEl = document.getElementById("err");
    var reportEl = document.getElementById("report");
    var statusEl = document.getElementById("status");
    goBtn.onclick = function () {
      var pid = document.getElementById("pid").value.trim();
      var base = document.getElementById("base").value.trim() || "${DEFAULT_BASE}";
      errEl.style.display = "none";
      reportEl.style.display = "none";
      if (!pid) {
        errEl.textContent = "Project ID is required.";
        errEl.style.display = "block";
        return;
      }
      goBtn.disabled = true;
      goBtn.textContent = "Building…";
      statusEl.textContent = "Fetching payload…";
      parent.postMessage({ pluginMessage: { type: "import", projectId: pid, base: base } }, "*");
    };
    document.getElementById("auto").onchange = function () {
      var base = document.getElementById("base").value.trim() || "${DEFAULT_BASE}";
      parent.postMessage({ pluginMessage: { type: "auto", enabled: this.checked, base: base } }, "*");
    };
    window.onmessage = function (event) {
      var msg = event.data && event.data.pluginMessage;
      if (!msg) return;
      if (msg.type === "auto-status") {
        document.getElementById("autostatus").textContent = msg.text;
      } else if (msg.type === "status") {
        statusEl.textContent = msg.text;
      } else if (msg.type === "error") {
        goBtn.disabled = false;
        goBtn.textContent = "Fetch payload & build frames";
        statusEl.textContent = "Failed";
        errEl.textContent = msg.text;
        errEl.style.display = "block";
      } else if (msg.type === "result") {
        goBtn.disabled = false;
        goBtn.textContent = "Fetch payload & build frames";
        statusEl.textContent = "Status: " + msg.report.status;
        var r = msg.report;
        var lines = [
          "Page: " + r.page_name,
          "Frames (" + r.frames_created.length + "): " + r.frames_created.map(function (f) { return f.name + " (" + f.width + "px)"; }).join(", "),
          "Sections: " + r.sections_created + " | Nodes: " + r.nodes_created,
          "Components: " + r.components_created + " | Instances: " + r.instances_created,
          "Auto Layout: " + r.auto_layout_status + " | Duration: " + r.duration_ms + "ms",
        ];
        if (r.skipped_operations && r.skipped_operations.length) {
          lines.push("Skipped: " + r.skipped_operations.join("; "));
        }
        if (r.failed_operations && r.failed_operations.length) {
          lines.push("Failed: " + r.failed_operations.join("; "));
        }
        if (r.warnings && r.warnings.length) {
          lines.push("Warnings: " + r.warnings.join("; "));
        }
        reportEl.textContent = lines.join("\\n");
        reportEl.style.display = "block";
      }
    };
  </script>
</div>`;

function hexToRgb(hex) {
  let h = String(hex || "").replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6 || /[^0-9a-fA-F]/.test(h)) return null;
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
}

function solid(hex, opacity) {
  const rgb = hexToRgb(hex);
  if (!rgb) return [];
  return [{ type: "SOLID", color: rgb, opacity: opacity == null ? 1 : opacity }];
}

function validateProjectId(projectId) {
  const cleaned = String(projectId || "").trim();
  if (!UUID_RE.test(cleaned)) {
    throw new Error("Invalid Project ID: expected a UUID from the PixelPilot project URL.");
  }
  return cleaned;
}

function validateApiBase(base) {
  const cleaned = String(base || DEFAULT_BASE).trim().replace(/\/+$/, "");
  if (!LOCAL_BASE_RE.test(cleaned)) {
    throw new Error(
      "API base must be http://localhost:<port> or http://127.0.0.1:<port> (matching manifest.json allowedDomains)."
    );
  }
  return cleaned;
}

function buildImportUrl(base, projectId) {
  const safeBase = validateApiBase(base);
  const safeId = validateProjectId(projectId);
  return safeBase + "/api/v1/projects/" + encodeURIComponent(safeId) + "/figma/payload";
}

function buildReportUrl(base, projectId) {
  const safeBase = validateApiBase(base);
  const safeId = validateProjectId(projectId);
  return safeBase + "/api/v1/projects/" + encodeURIComponent(safeId) + "/figma/report";
}

function validatePayload(payload, expectedProjectId) {
  if (!payload || typeof payload !== "object") {
    throw new Error("Payload is empty or missing — run Website Analysis and Design System first.");
  }
  if (payload.schema !== EXPECTED_SCHEMA) {
    throw new Error(
      "Unsupported payload schema: expected " + EXPECTED_SCHEMA + ", got " + String(payload.schema) + "."
    );
  }
  if (!payload.project || typeof payload.project.id !== "string" || !payload.project.id.trim()) {
    throw new Error("Payload is missing project.id.");
  }
  if (expectedProjectId && payload.project.id.toLowerCase() !== expectedProjectId.toLowerCase()) {
    throw new Error("Payload project ID does not match the requested project.");
  }
  if (typeof payload.manifest_version !== "number" || payload.manifest_version < 1) {
    throw new Error("Payload is missing a valid manifest_version.");
  }
  if (!Array.isArray(payload.frames) || payload.frames.length === 0) {
    throw new Error("Payload contains no frames — generate the design manifest first.");
  }
  for (const frame of payload.frames) {
    if (!frame || typeof frame.name !== "string" || !frame.name.trim()) {
      throw new Error("Malformed payload: every frame must have a non-empty name.");
    }
    const width = Number(frame.width);
    if (!Number.isFinite(width) || width <= 0) {
      throw new Error("Malformed payload: frame '" + frame.name + "' has invalid width.");
    }
  }
  return payload;
}

function computeUniquePageName(existingNames, projectName, manifestVersion) {
  const base =
    "PixelPilot — " +
    String(projectName || "Import").trim() +
    (manifestVersion ? " (v" + manifestVersion + ")" : "");
  const taken = new Set((existingNames || []).map((n) => String(n)));
  if (!taken.has(base)) return base;
  let run = 2;
  while (taken.has(base + " — run " + run)) {
    run += 1;
  }
  return base + " — run " + run;
}

async function fetchJsonWithTimeout(url, options) {
  const canAbort = typeof AbortController !== "undefined";
  const controller = canAbort ? new AbortController() : null;
  let timer = null;
  if (controller) {
    timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  }
  try {
    const fetchOpts = Object.assign({}, options || {});
    if (controller) fetchOpts.signal = controller.signal;
    const response = await fetch(url, fetchOpts);
    if (response.status === 404) {
      throw new Error("Project not found (HTTP 404) at " + url);
    }
    if (!response.ok) {
      throw new Error("API returned HTTP " + response.status + " for " + url);
    }
    return await response.json();
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new Error("Request timed out after " + (FETCH_TIMEOUT_MS / 1000) + "s: " + url);
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadFonts() {
  const candidates = [
    [{ family: "Inter", style: "Regular" }, { family: "Inter", style: "Bold" }],
    [{ family: "Roboto", style: "Regular" }, { family: "Roboto", style: "Bold" }],
    [{ family: "Helvetica", style: "Regular" }, { family: "Helvetica", style: "Bold" }],
  ];
  for (const [regular, bold] of candidates) {
    try {
      await figma.loadFontAsync(regular);
      await figma.loadFontAsync(bold);
      return { regular, bold };
    } catch (e) {
      /* try next available family */
    }
  }
  throw new Error("No loadable font found (expected Inter, Roboto, or Helvetica).");
}

function makeText(chars, size, font, color) {
  const t = figma.createText();
  t.fontName = font;
  t.fontSize = size;
  t.characters = String(chars);
  t.fills = solid(color);
  return t;
}

function colorByName(tokens, name, fallback) {
  const list = (tokens && tokens.colors) || [];
  for (const entry of list) {
    if (entry.name === name && hexToRgb(entry.value)) return entry.value;
  }
  return fallback;
}

function responsivePadding(width) {
  if (width >= 1200) return { top: 72, bottom: 72, left: 96, right: 96, heading: 40, gap: 48 };
  if (width >= 600) return { top: 56, bottom: 56, left: 48, right: 48, heading: 32, gap: 36 };
  return { top: 40, bottom: 40, left: 24, right: 24, heading: 26, gap: 28 };
}

// ---- Captured-layout rendering: real positions, text styles, variables, images ----
function parseColor(value) {
  const m = /rgba?\(([^)]+)\)/.exec(String(value || ""));
  if (!m) return null;
  const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
  const a = p.length > 3 ? p[3] : 1;
  if (!(a > 0)) return null;
  return { color: { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255 }, opacity: a };
}

function px(value) {
  const n = Number(String(value || "").replace("px", "").trim());
  return Number.isFinite(n) ? n : 0;
}

function figmaAlign(cssValue) {
  const v = String(cssValue || "").trim().toLowerCase();
  const map = {
    "flex-start": "MIN", "start": "MIN",
    "flex-end": "MAX", "end": "MAX",
    "center": "CENTER",
    "space-between": "SPACE_BETWEEN",
    "space-around": "SPACE_AROUND",
    "space-evenly": "SPACE_EVENLY",
    "stretch": "STRETCH", "baseline": "BASELINE",
  };
  return map[v] || null;
}

// Apply Figma Auto Layout to a frame/component when the captured source uses flexbox.
// Never changes x/y positions and never adds elements — only layout-mode properties.
function applyAutoLayout(node, spec) {
  const style = spec.style || {};
  // Only real flex containers. Computed flex-direction exists on every
  // element ("row" by default), so it must not trigger Auto Layout alone.
  const isFlex = style.display === "flex";
  if (!isFlex) return false;
  const dir = String(style["flex-direction"] || "row").trim().toLowerCase();
  const vertical = dir === "column" || dir === "column-reverse";
  node.layoutMode = vertical ? "VERTICAL" : "HORIZONTAL";
  node.primaryAxisSizingMode = "FIXED";
  node.counterAxisSizingMode = "AUTO";
  let pt = px(style["padding-top"]);
  let pr = px(style["padding-right"]);
  let pb = px(style["padding-bottom"]);
  let pl = px(style["padding-left"]);
  if (pt === 0 && pr === 0 && pb === 0 && pl === 0 && style.padding) {
    pt = pr = pb = pl = px(style.padding);
  }
  node.paddingTop = pt;
  node.paddingRight = pr;
  node.paddingBottom = pb;
  node.paddingLeft = pl;
  const gap = vertical ? px(style["row-gap"]) : px(style["column-gap"]);
  if (Number.isFinite(gap) && gap > 0) node.itemSpacing = gap;
  const jc = figmaAlign(style["justify-content"]);
  const ai = figmaAlign(style["align-items"]);
  if (jc) node.primaryAxisAlignItems = jc;
  if (ai) node.counterAxisAlignItems = ai;
  return true;
}

async function buildLayout(payload) {
  const startedAt = Date.now();
  const page = figma.createPage();
  page.name = computeUniquePageName(
    figma.root.children.map((p) => p.name), payload.project.name, payload.manifest_version
  );
  figma.currentPage = page;

  const warnings = [];
  const failed = [];
  const fontCache = new Map();
  const textStyles = new Map();
  const variables = new Map();
  const componentsBySig = new Map();
  const nameCounts = new Map();
  let componentsCreated = 0;
  let nodes = 1;
  let instances = 0;
  let autoLayoutCount = 0;
  // Semantic variable names from the manifest tokens (color/brand -> "brand").
  const tokenNames = new Map();
  for (const t of (payload.tokens && payload.tokens.colors) || []) {
    const rgb = hexToRgb(t.value);
    if (!rgb) continue;
    const hex = [rgb.r, rgb.g, rgb.b]
      .map((v) => Math.round(v * 255).toString(16).padStart(2, "0"))
      .join("");
    if (!tokenNames.has(hex)) {
      tokenNames.set(hex, String(t.name || "").replace(/^color\//, "") || "color/" + hex);
    }
  }
  let collection = null;
  try {
    collection = figma.variables.createVariableCollection(page.name);
  } catch (e) {
    warnings.push("Variables unavailable: " + e.message);
  }

  function paint(value) {
    const c = parseColor(value);
    if (!c) return [];
    let fill = { type: "SOLID", color: c.color, opacity: c.opacity };
    if (collection && c.opacity === 1) {
      const hex = [c.color.r, c.color.g, c.color.b]
        .map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
      try {
        if (!variables.has(hex)) {
          const v = figma.variables.createVariable(tokenNames.get(hex) || "color/" + hex, collection, "COLOR");
          v.setValueForMode(collection.modes[0].modeId, c.color);
          variables.set(hex, v);
        }
        fill = figma.variables.setBoundVariableForPaint(fill, "color", variables.get(hex));
      } catch (e) {
        warnings.push("Variable not bound for #" + hex);
        collection = null;
      }
    }
    return [fill];
  }

  async function font(family, weight) {
    const first = String(family).split(",")[0].replace(/["']/g, "").trim();
    const style = weight >= 700 ? "Bold" : weight >= 600 ? "Semi Bold" : weight >= 500 ? "Medium" : "Regular";
    const key = first + "|" + style;
    if (!fontCache.has(key)) {
      const options = [
        { family: first, style: style }, { family: first, style: "Regular" },
        { family: "Inter", style: style }, { family: "Inter", style: "Regular" },
      ];
      for (const option of options) {
        try {
          await figma.loadFontAsync(option);
          fontCache.set(key, option);
          if (option.family !== first) warnings.push("Font '" + first + "' replaced by " + option.family);
          break;
        } catch (e) { /* try next */ }
      }
    }
    return fontCache.get(key);
  }

  async function makeTextNode(spec) {
    const t = figma.createText();
    const f = await font(spec.family, spec.weight);
    const size = Math.max(spec.size, 1);
    const key = f.family + "/" + f.style + "/" + size;
    t.fontName = f;
    t.fontSize = size;
    t.characters = spec.text;
    t.name = String(spec.text || "Text").replace(/\s+/g, " ").trim().slice(0, 40) || "Text";
    try {
      if (spec.lineHeight) t.lineHeight = { value: spec.lineHeight, unit: "PIXELS" };
      if (spec.letterSpacing) t.letterSpacing = { value: spec.letterSpacing, unit: "PIXELS" };
    } catch (e) {
      warnings.push("Text metrics not applied: '" + String(spec.text || "").slice(0, 24) + "'");
    }
    try {
      if (!textStyles.has(key)) {
        const s = figma.createTextStyle();
        s.name = page.name + "/" + key;
        s.fontName = f;
        s.fontSize = size;
        textStyles.set(key, s);
      }
      if (t.setTextStyleIdAsync) await t.setTextStyleIdAsync(textStyles.get(key).id);
    } catch (e) {
      warnings.push("Text style not applied: " + key);
    }
    t.fills = paint(spec.color);
    if (spec.lines > 1) {
      t.textAutoResize = "HEIGHT";
      t.resize(spec.w + 2, Math.max(spec.h, 1));
      t.textAlignHorizontal = spec.align === "center" ? "CENTER" : spec.align === "right" ? "RIGHT" : "LEFT";
    } else {
      t.textAutoResize = "WIDTH_AND_HEIGHT";
    }
    return t;
  }

  function imagePaint(data) {
    return [{ type: "IMAGE", scaleMode: "FILL", imageHash: figma.createImage(figma.base64Decode(data)).hash }];
  }

  function specTexts(spec, out) {
    for (const c of (spec && spec.children) || []) {
      if (c.type === "TEXT") out.push(c.text);
      else specTexts(c, out);
    }
    return out;
  }

  function textSnippet(spec) {
    const t = String(specTexts(spec, [])[0] || "").replace(/\s+/g, " ").trim();
    return t ? t.slice(0, 28) : "";
  }

  // Descriptive, human-scan-able layer names: landmark/role first, then a
  // short content snippet so repeated generic containers stay tellable apart.
  function layerNameFor(spec) {
    const tag = String(spec.tag || "").toLowerCase();
    const named = String(spec.name || "");
    const lower = named.toLowerCase();
    const snip = textSnippet(spec);
    if (tag === "header") return "Header";
    if (tag === "nav") return "Nav";
    if (tag === "footer") return "Footer";
    if (tag === "main") return "Main";
    if (tag === "button") return snip ? "Button · " + snip : "Button";
    if (/^h[1-6]$/.test(tag)) return tag.toUpperCase() + (snip ? " · " + snip : "");
    if (lower.includes("hero")) return "Hero" + (snip ? " · " + snip : "");
    if (lower.includes("card")) return "Card" + (snip ? " · " + snip : "");
    if (spec.svg || spec.image) return "Image" + (snip ? " · " + snip : "");
    if (named && !["div", "section", "span", "li", "ul", "ol"].includes(lower)) {
      return named;
    }
    if (tag === "section") return "Section" + (snip ? " · " + snip : "");
    if (named) return named + (snip ? " · " + snip : "");
    return tag ? tag.charAt(0).toUpperCase() + tag.slice(1) : "Frame";
  }

  function uniqueLayerName(parent, base) {
    let byName = nameCounts.get(parent);
    if (!byName) {
      byName = new Map();
      nameCounts.set(parent, byName);
    }
    const n = (byName.get(base) || 0) + 1;
    byName.set(base, n);
    return n === 1 ? base : base + " " + n;
  }

  function applyTextOverrides(instance, spec) {
    try {
      const targets = [];
      (function walk(n) {
        for (const c of n.children || []) {
          if (c.type === "TEXT") targets.push(c);
          else walk(c);
        }
      })(instance);
      const texts = specTexts(spec, []);
      targets.forEach((t, i) => {
        if (i < texts.length) t.characters = texts[i];
      });
    } catch (e) {
      warnings.push(
        "Text override failed on instance '" + (spec.name || spec.tag || "block") + "'"
      );
    }
  }

  const sigCache = new WeakMap();
  const countCache = new WeakMap();
  // Structural signature: tags + text-leaf shape, ignoring text content and
  // geometry, so genuinely repeating blocks (cards, list rows, buttons with
  // different labels) map to one component while lookalikes do not.
  function signatureOf(spec) {
    if (!spec || typeof spec !== "object") return "";
    if (spec.type === "TEXT") return "text";
    if (sigCache.has(spec)) return sigCache.get(spec);
    const tag = String(spec.tag || "frame").toLowerCase();
    const kids = (spec.children || []).slice(0, 16).map(signatureOf).join(";");
    const sig = tag + "(" + kids + ")";
    sigCache.set(spec, sig);
    return sig;
  }

  function subtreeCount(spec) {
    if (!spec || typeof spec !== "object") return 0;
    if (countCache.has(spec)) return countCache.get(spec);
    let n = 1;
    for (const c of spec.children || []) n += subtreeCount(c);
    countCache.set(spec, n);
    return n;
  }

  async function build(spec, parent) {
    let appliedAutoLayout = false;
    let node;
    try {
      if (spec.type === "TEXT") {
        node = await makeTextNode(spec);
      } else if (spec.svg || (spec.image && spec.image.kind === "svg")) {
        node = figma.createNodeFromSvg(spec.svg || spec.image.data);
        node.resize(Math.max(spec.w, 1), Math.max(spec.h, 1));
        node.name = uniqueLayerName(parent, layerNameFor(spec));
      } else {
        const tagLower = (spec.tag || "").toLowerCase();
        const sig = signatureOf(spec);
        const isRepeated = repeatedSignatures.has(sig);
        if (isRepeated && componentsBySig.has(sig)) {
          node = componentsBySig.get(sig).createInstance();
          parent.appendChild(node);
          node.x = spec.x;
          node.y = spec.y;
          try {
            node.resize(Math.max(spec.w, 1), Math.max(spec.h, 1));
          } catch (e) { /* instance keeps component size */ }
          node.name = uniqueLayerName(parent, layerNameFor(spec));
          applyTextOverrides(node, spec);
          instances += 1;
          nodes += 1;
          return node;
        }
        node = (tagLower === "button" || isRepeated) ? figma.createComponent() : figma.createFrame();
        if (node.type === "COMPONENT") componentsCreated += 1;
        if (isRepeated) componentsBySig.set(sig, node);
        node.resize(Math.max(spec.w, 1), Math.max(spec.h, 1));
        node.clipsContent = false;
        node.fills = spec.image ? imagePaint(spec.image.data) : paint(spec.fill);
        node.cornerRadius = parseFloat(spec.radius) || 0;
        node.opacity = spec.opacity;
        const border = parseFloat(spec.border) || 0;
        if (border > 0 && parseColor(spec.border)) {
          node.strokes = paint(spec.border);
          node.strokeWeight = border;
        }
        node.name = uniqueLayerName(parent, layerNameFor(spec));
        if (node.type === "FRAME" || node.type === "COMPONENT") {
          appliedAutoLayout = applyAutoLayout(node, spec);
        }
      }
      if (appliedAutoLayout) autoLayoutCount += 1;
      parent.appendChild(node);
      node.x = spec.x;
      node.y = spec.y;
      nodes += 1;
      for (const child of spec.children || []) await build(child, node);
    } catch (e) {
      failed.push(spec.name + ": " + e.message);
    }
    return node;
  }

  // Detect structurally repeating blocks across the captured page so they
  // become one reusable component plus instances (with per-instance text).
  const repeatedSignatures = new Set();
  {
    const counts = new Map();
    const visit = (spec) => {
      if (!spec || typeof spec !== "object") return;
      if (spec.type === "FRAME" && !spec.svg && !spec.image) {
        const n = subtreeCount(spec);
        if (n >= 2 && n <= 60) {
          const sig = signatureOf(spec);
          counts.set(sig, (counts.get(sig) || 0) + 1);
        }
      }
      for (const c of spec.children || []) visit(c);
    };
    for (const f of payload.layout.frames || []) visit(f.root);
    for (const [sig, c] of counts) if (c >= 2) repeatedSignatures.add(sig);
  }
  const framesReport = [];
  let x = 0;
  for (const spec of payload.layout.frames) {
    const frame = figma.createFrame();
    frame.name = spec.name + " " + spec.width;
    frame.resize(spec.width, Math.max(spec.height, 1));
    frame.fills = parseColor(spec.background) ? paint(spec.background) : paint("rgb(255,255,255)");
    page.appendChild(frame);
    frame.x = x;
    x += spec.width + 120;
    let frameAutoLayoutApplied = false;
    const before = autoLayoutCount;
    if (spec.root) await build(spec.root, frame);
    frameAutoLayoutApplied = autoLayoutCount > before;
    framesReport.push({
      name: frame.name, width: spec.width, height: spec.height, node_id: frame.id || null,
      sections_created: spec.root ? spec.root.children.length : 0,
      auto_layout_applied: frameAutoLayoutApplied,
    });
  }
  if (autoLayoutCount > 0) {
    warnings.push("Auto Layout applied to captured flex frames without moving elements.");
  } else {
    warnings.push("No Auto Layout applied; layers use exact captured positions.");
  }
  figma.viewport.scrollAndZoomIntoView(page.children);
  return {
    status: failed.length ? "partial" : "completed",
    manifest_version: payload.manifest_version,
    file_name: figma.root.name || null,
    page_name: page.name,
    page_id: page.id || null,
    frames_created: framesReport,
    sections_created: framesReport.reduce((n, f) => n + f.sections_created, 0),
    components_created: componentsCreated,
    instances_created: instances,
    nodes_created: nodes,
    auto_layout_status: autoLayoutCount > 0 ? "applied" : "unavailable",
    duration_ms: Date.now() - startedAt,
    failed_operations: failed.slice(0, 20),
    skipped_operations: [],
    warnings: Array.from(new Set(warnings)).slice(0, 20),
    error_message: failed[0] || null,
  };
}

async function buildDesign(payload, expectedProjectId) {
  const startedAt = Date.now();
  validatePayload(payload, expectedProjectId);
  if (payload.layout) return buildLayout(payload);

  const fonts = await loadFonts();
  const tokens = payload.tokens || {};
  const bg = colorByName(tokens, "color/background", "#ffffff");
  const textColor = colorByName(tokens, "color/text", "#111827");
  const brand = colorByName(tokens, "color/brand", "#2563eb");

  const existingPageNames =
    figma.root && Array.isArray(figma.root.children)
      ? figma.root.children.map((p) => p.name)
      : [];
  const pageName = computeUniquePageName(
    existingPageNames,
    payload.project && payload.project.name,
    payload.manifest_version
  );

  const page = figma.createPage();
  page.name = pageName;
  figma.currentPage = page;

  let nodesCreated = 1; // page itself
  let sectionsCreated = 0;
  let componentsCreated = 0;
  let instancesCreated = 0;
  let autoLayoutCount = 0;
  let autoLayoutAttempts = 0;
  const skippedOperations = [];
  const failedOperations = [];
  const warnings = [];
  const createdFrames = [];
  const framesReport = [];

  // Build reusable button components where supported by the Plugin API.
  const buttonLabels = Array.isArray(payload.buttons) ? payload.buttons.slice(0, 6) : [];
  const buttonComponents = new Map();
  if (buttonLabels.length > 0 && typeof figma.createComponent === "function") {
    const compStrip = figma.createFrame();
    compStrip.name = "Components / Buttons";
    compStrip.layoutMode = "HORIZONTAL";
    compStrip.primaryAxisSizingMode = "AUTO";
    compStrip.counterAxisSizingMode = "AUTO";
    compStrip.itemSpacing = 16;
    compStrip.paddingTop = 16;
    compStrip.paddingBottom = 16;
    compStrip.paddingLeft = 16;
    compStrip.paddingRight = 16;
    compStrip.fills = solid("#f8fafc");
    nodesCreated += 1;

    for (const label of buttonLabels) {
      try {
        const comp = figma.createComponent();
        comp.name = "Button / " + label;
        comp.layoutMode = "HORIZONTAL";
        comp.primaryAxisSizingMode = "AUTO";
        comp.counterAxisSizingMode = "AUTO";
        comp.paddingTop = 12;
        comp.paddingBottom = 12;
        comp.paddingLeft = 20;
        comp.paddingRight = 20;
        comp.cornerRadius = 8;
        comp.fills = solid(brand);
        const txt = makeText(label, 14, fonts.bold, "#ffffff");
        comp.appendChild(txt);
        compStrip.appendChild(comp);
        buttonComponents.set(label, comp);
        componentsCreated += 1;
        nodesCreated += 2;
      } catch (err) {
        skippedOperations.push("Component 'Button / " + label + "' fallback to frame");
      }
    }
    page.appendChild(compStrip);
    compStrip.x = 0;
    compStrip.y = 0;
  } else if (buttonLabels.length > 0) {
    skippedOperations.push("figma.createComponent unavailable — buttons rendered as frames");
  }

  let y = buttonComponents.size > 0 ? 140 : 0;

  // Typography font load attempt (fallback honestly recorded).
  const declaredFamily = tokens.font ? String(tokens.font) : null;
  const displayFamily = declaredFamily || (fonts.regular.family + " (fallback — none in manifest)");
  let specFont = fonts.regular;
  if (!declaredFamily) {
    warnings.push(
      "No font family was present in the manifest (provenance: " +
        String(tokens.font_provenance || "unavailable") +
        "); used " +
        fonts.regular.family +
        " only for Figma rendering."
    );
  } else {
    try {
      const candidate = { family: declaredFamily, style: "Regular" };
      await figma.loadFontAsync(candidate);
      specFont = candidate;
    } catch (e) {
      warnings.push("Font '" + declaredFamily + "' unavailable in Figma Desktop; used " + fonts.regular.family + " fallback.");
    }
  }

  for (const frameSpec of payload.frames) {
    try {
      const width = Math.round(Number(frameSpec.width));
      const pad = responsivePadding(width);
      const frame = figma.createFrame();
      frame.name = String(frameSpec.name);
      frame.resize(width, 400);
      autoLayoutAttempts += 1;
      let frameAutoLayout = false;
      try {
        frame.layoutMode = "VERTICAL";
        frame.primaryAxisSizingMode = "AUTO";
        frame.counterAxisSizingMode = "FIXED";
        frame.paddingTop = pad.top;
        frame.paddingBottom = pad.bottom;
        frame.paddingLeft = pad.left;
        frame.paddingRight = pad.right;
        frame.itemSpacing = pad.gap;
        frameAutoLayout = true;
        autoLayoutCount += 1;
      } catch (e) {
        skippedOperations.push("Auto Layout skipped on frame '" + frame.name + "'");
      }
      frame.fills = solid(frameSpec.background || bg);
      nodesCreated += 1;

      const eyebrow = makeText(
        (payload.project && payload.project.name) || "PixelPilot",
        13,
        fonts.bold,
        brand
      );
      frame.appendChild(eyebrow);
      nodesCreated += 1;

      let frameSections = 0;
      for (const sectionSpec of frameSpec.sections || []) {
        const section = figma.createFrame();
        section.name = String(sectionSpec.name || "Section");
        section.layoutMode = "VERTICAL";
        section.primaryAxisSizingMode = "AUTO";
        section.counterAxisSizingMode = "FIXED";
        section.itemSpacing = 14;
        section.fills = [];
        section.clipsContent = false;
        nodesCreated += 1;

        const heading = makeText(String(sectionSpec.name || "Section"), pad.heading, fonts.bold, textColor);
        heading.textAutoResize = "HEIGHT";
        section.appendChild(heading);
        heading.layoutAlign = "STRETCH";
        nodesCreated += 1;

        if (sectionSpec.body) {
          const body = makeText(String(sectionSpec.body), 16, fonts.regular, textColor);
          body.textAutoResize = "HEIGHT";
          body.opacity = 0.8;
          section.appendChild(body);
          body.layoutAlign = "STRETCH";
          nodesCreated += 1;
        }

        const sectionButtons = buttonLabels.slice(0, 3);
        if (sectionButtons.length > 0 && frameSections === 0) {
          const row = figma.createFrame();
          row.name = "Actions";
          row.layoutMode = "HORIZONTAL";
          row.primaryAxisSizingMode = "AUTO";
          row.counterAxisSizingMode = "AUTO";
          row.itemSpacing = 12;
          row.fills = [];
          nodesCreated += 1;
          for (const label of sectionButtons) {
            const master = buttonComponents.get(label);
            if (master && typeof master.createInstance === "function") {
              row.appendChild(master.createInstance());
              instancesCreated += 1;
              nodesCreated += 1;
            } else {
              const btn = figma.createFrame();
              btn.name = "Button / " + label;
              btn.layoutMode = "HORIZONTAL";
              btn.primaryAxisSizingMode = "AUTO";
              btn.counterAxisSizingMode = "AUTO";
              btn.paddingTop = 12;
              btn.paddingBottom = 12;
              btn.paddingLeft = 20;
              btn.paddingRight = 20;
              btn.cornerRadius = 8;
              btn.fills = solid(brand);
              btn.appendChild(makeText(String(label), 14, fonts.bold, "#ffffff"));
              row.appendChild(btn);
              nodesCreated += 2;
            }
          }
          section.appendChild(row);
        }

        frame.appendChild(section);
        section.layoutAlign = "STRETCH";
        sectionsCreated += 1;
        frameSections += 1;
      }

      // Colour token swatch strip.
      const swatches = (tokens.colors || []).slice(0, 12);
      if (swatches.length > 0) {
        const strip = figma.createFrame();
        strip.name = "Colour tokens";
        strip.layoutMode = "HORIZONTAL";
        strip.primaryAxisSizingMode = "AUTO";
        strip.counterAxisSizingMode = "AUTO";
        strip.itemSpacing = 12;
        strip.fills = [];
        nodesCreated += 1;
        for (const token of swatches) {
          if (!hexToRgb(token.value)) continue;
          const cell = figma.createFrame();
          cell.name = token.name;
          cell.layoutMode = "VERTICAL";
          cell.primaryAxisSizingMode = "AUTO";
          cell.counterAxisSizingMode = "AUTO";
          cell.itemSpacing = 6;
          cell.fills = [];
          const chip = figma.createRectangle();
          chip.resize(64, 64);
          chip.cornerRadius = 8;
          chip.fills = solid(token.value);
          chip.strokes = solid("#000000", 0.08);
          chip.strokeWeight = 1;
          cell.appendChild(chip);
          cell.appendChild(makeText(String(token.name).replace("color/", ""), 10, fonts.regular, textColor));
          cell.appendChild(makeText(String(token.value), 9, fonts.regular, textColor));
          strip.appendChild(cell);
          nodesCreated += 4;
        }
        frame.appendChild(strip);
        strip.layoutAlign = "STRETCH";
      }

      // Typography specimen.
      const specimen = figma.createFrame();
      specimen.name = "Typography";
      specimen.layoutMode = "VERTICAL";
      specimen.primaryAxisSizingMode = "AUTO";
      specimen.counterAxisSizingMode = "AUTO";
      specimen.itemSpacing = 8;
      specimen.fills = [];
      specimen.appendChild(makeText("Aa — " + displayFamily, Math.min(56, pad.heading + 12), specFont, textColor));
      specimen.appendChild(
        makeText(
          "Manifest v" + payload.manifest_version + " · " + width + "px viewport · editable native nodes.",
          13,
          fonts.regular,
          textColor
        )
      );
      frame.appendChild(specimen);
      specimen.layoutAlign = "STRETCH";
      nodesCreated += 3;

      page.appendChild(frame);
      frame.x = 0;
      frame.y = y;
      y += (frame.height || 600) + 120;
      createdFrames.push(frame);
      framesReport.push({
        name: frame.name,
        width: width,
        height: typeof frame.height === "number" ? Math.round(frame.height) : null,
        node_id: frame.id || null,
        sections_created: frameSections,
        auto_layout_applied: frameAutoLayout,
      });
    } catch (frameError) {
      failedOperations.push(
        "Frame '" + frameSpec.name + "': " + (frameError && frameError.message ? frameError.message : String(frameError))
      );
    }
  }

  if (createdFrames.length > 0 && figma.viewport && typeof figma.viewport.scrollAndZoomIntoView === "function") {
    figma.viewport.scrollAndZoomIntoView(createdFrames);
  }

  const autoLayoutStatus =
    autoLayoutAttempts === 0
      ? "unavailable"
      : autoLayoutCount === autoLayoutAttempts
        ? "applied"
        : autoLayoutCount > 0
          ? "partial"
          : "unavailable";

  const status =
    framesReport.length === 0
      ? "failed"
      : failedOperations.length > 0
        ? "partial"
        : "completed";

  return {
    status: status,
    manifest_version: payload.manifest_version,
    file_name: figma.root && figma.root.name ? figma.root.name : null,
    page_name: pageName,
    page_id: page.id || null,
    frames_created: framesReport,
    sections_created: sectionsCreated,
    components_created: componentsCreated,
    instances_created: instancesCreated,
    nodes_created: nodesCreated,
    auto_layout_status: autoLayoutStatus,
    duration_ms: Math.max(0, Date.now() - startedAt),
    failed_operations: failedOperations,
    skipped_operations: skippedOperations,
    warnings: warnings,
    error_message: failedOperations.length > 0 ? failedOperations[0] : null,
  };
}

async function postReportBestEffort(base, projectId, report) {
  try {
    const url = buildReportUrl(base, projectId);
    await fetchJsonWithTimeout(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(report),
    });
  } catch (err) {
    report.warnings.push(
      "Could not save report to PixelPilot API: " + (err && err.message ? err.message : String(err))
    );
  }
}

let isImporting = false;
let autoTimer = null;

function autoStatus(text) {
  figma.ui.postMessage({ type: "auto-status", text: text });
}

async function autoPoll(base) {
  if (isImporting) return;
  try {
    const safeBase = validateApiBase(base);
    const last = figma.root.getPluginData(BRIDGE_KEY) || "";
    const url =
      safeBase + "/api/v1/figma/bridge/feed?since=" + encodeURIComponent(last);
    const feed = await fetchJsonWithTimeout(url);
    if (!feed || !feed.key) {
      autoStatus("Auto: waiting for a validated project…");
      return;
    }
    if (feed.validation !== "passed") {
      autoStatus("Auto: gated — validation is " + String(feed.validation || "pending"));
      return;
    }
    if (!feed.has_update || feed.key === last || !feed.payload) {
      autoStatus("Auto: up to date — " + (feed.project_name || "project"));
      return;
    }
    isImporting = true;
    const report = await buildDesign(feed.payload, feed.project_id || undefined);
    figma.root.setPluginData(BRIDGE_KEY, feed.key);
    await postReportBestEffort(safeBase, feed.project_id, report);
    autoStatus("Auto: built " + report.frames_created.length + " frame(s) — " + (feed.project_name || "project"));
    figma.ui.postMessage({ type: "result", report: report });
    figma.notify("PixelPilot auto: built " + report.frames_created.length + " frame(s) on '" + report.page_name + "'");
  } catch (error) {
    autoStatus("Auto error: " + (error && error.message ? error.message : String(error)));
  } finally {
    isImporting = false;
  }
}

function setAuto(enabled, base) {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  if (enabled) {
    autoStatus("Auto: on — polling every 5s…");
    void autoPoll(base || DEFAULT_BASE);
    autoTimer = setInterval(() => void autoPoll(base || DEFAULT_BASE), 5000);
  } else {
    autoStatus("Auto: off");
  }
}

if (typeof figma !== "undefined" && figma.showUI) {
  figma.showUI(UI_HTML, { width: 380, height: 420 });

  figma.ui.onmessage = async (msg) => {
    if (!msg) return;
    if (msg.type === "auto") {
      setAuto(Boolean(msg.enabled), msg.base);
      return;
    }
    if (msg.type !== "import") return;
    if (isImporting) {
      figma.ui.postMessage({
        type: "error",
        text: "An import is already running. Please wait for it to finish.",
      });
      return;
    }

    isImporting = true;
    try {
      const safeBase = validateApiBase(msg.base || DEFAULT_BASE);
      const safeProjectId = validateProjectId(msg.projectId);
      const url = buildImportUrl(safeBase, safeProjectId);
      figma.ui.postMessage({ type: "status", text: "Fetching payload from backend…" });
      const payload = await fetchJsonWithTimeout(url);
      if (payload === null) {
        throw new Error(
          "No design manifest exists yet for this project. Run Website Analysis and generate the Design System first."
        );
      }
      validatePayload(payload, safeProjectId);
      figma.ui.postMessage({ type: "status", text: "Building native Figma nodes…" });
      const report = await buildDesign(payload, safeProjectId);
      if (payload.project && payload.project.id && payload.manifest_version) {
        figma.root.setPluginData(
          BRIDGE_KEY,
          payload.project.id + ":" + payload.manifest_version
        );
      }
      await postReportBestEffort(safeBase, safeProjectId, report);
      figma.ui.postMessage({ type: "result", report: report });
      figma.notify(
        "PixelPilot: " +
          report.status +
          " — " +
          report.frames_created.length +
          " frame(s) on '" +
          report.page_name +
          "'"
      );
    } catch (error) {
      const detail = error && error.message ? error.message : String(error);
      figma.notify("PixelPilot import failed: " + detail, { error: true });
      figma.ui.postMessage({ type: "error", text: detail });
    } finally {
      isImporting = false;
    }
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    DEFAULT_BASE,
    EXPECTED_SCHEMA,
    hexToRgb,
    solid,
    validateProjectId,
    validateApiBase,
    buildImportUrl,
    buildReportUrl,
    validatePayload,
    computeUniquePageName,
    buildDesign,
    buildLayout,
  };
}
