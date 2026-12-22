/**
 * PixelPilot Import — Figma dev plugin.
 *
 * Figma's REST API is read-only, so real file generation happens through
 * this plugin: it fetches GET /api/v1/projects/{id}/figma/payload from
 * the local PixelPilot API and builds editable frames (sections, copy,
 * buttons, colour swatches, type specimen) inside the current file.
 *
 * Load it once per machine via
 * Figma desktop → Plugins → Development → Import plugin from manifest…
 * (see figma-plugin/README.md for the full walkthrough).
 */

const DEFAULT_BASE = "http://localhost:8000";

const UI_HTML = `
<div style="font-family: Inter, sans-serif; padding: 14px; background: #0b1220; color: #e2e8f0; height: 100%; box-sizing: border-box;">
  <div style="font-size: 13px; font-weight: 600; margin-bottom: 4px;">PixelPilot Import</div>
  <div style="font-size: 11px; color: #94a3b8; margin-bottom: 10px;">
    Fetches the generated design from your local API and builds frames in this file.
  </div>
  <label style="font-size: 11px; color: #94a3b8;">Project ID</label>
  <input id="pid" type="text" placeholder="22cec8c0-64db-400b-8a45-..."
    style="width: 100%; box-sizing: border-box; margin: 4px 0 8px; padding: 7px 8px; border-radius: 6px; border: 1px solid #334155; background: #111827; color: #e2e8f0; font-size: 12px;" />
  <label style="font-size: 11px; color: #94a3b8;">API base (optional)</label>
  <input id="base" type="text" value="${DEFAULT_BASE}"
    style="width: 100%; box-sizing: border-box; margin: 4px 0 10px; padding: 7px 8px; border-radius: 6px; border: 1px solid #334155; background: #111827; color: #e2e8f0; font-size: 12px;" />
  <button id="go"
    style="width: 100%; padding: 9px; border: 0; border-radius: 6px; background: #2563eb; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer;">
    Fetch &amp; build frames
  </button>
  <div style="display: flex; align-items: center; gap: 6px; margin-top: 10px;">
    <input id="auto" type="checkbox" style="accent-color: #2563eb;" />
    <label for="auto" style="font-size: 11px; color: #94a3b8; cursor: pointer;">
      Auto-render new projects (bridge)
    </label>
  </div>
  <div id="autostatus" style="margin-top: 6px; font-size: 11px; color: #64748b;">
    Auto: off
  </div>
  <div id="err" style="display: none; margin-top: 8px; font-size: 11px; color: #f87171; white-space: pre-wrap;"></div>
  <script>
    document.getElementById("go").onclick = function () {
      var pid = document.getElementById("pid").value.trim();
      var base = document.getElementById("base").value.trim() || "${DEFAULT_BASE}";
      var err = document.getElementById("err");
      err.style.display = "none";
      if (!pid) { err.textContent = "Project ID is required."; err.style.display = "block"; return; }
      parent.postMessage({ pluginMessage: { type: "import", url: base.replace(/\\/$/, "") + "/api/v1/projects/" + encodeURIComponent(pid) + "/figma/payload" } }, "*");
    };
    document.getElementById("auto").onchange = function () {
      var base = document.getElementById("base").value.trim() || "${DEFAULT_BASE}";
      parent.postMessage({ pluginMessage: { type: "auto", enabled: this.checked, base: base } }, "*");
    };
    window.onmessage = function (event) {
      var msg = event.data && event.data.pluginMessage;
      if (msg && msg.type === "auto-status") {
        document.getElementById("autostatus").textContent = msg.text;
      }
    };
  </script>
</div>`;

figma.showUI(UI_HTML, { width: 340, height: 285 });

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

function resolveColor(tokens, fallback) {
  return fallback;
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
      /* try the next family */
    }
  }
  throw new Error("No loadable font found (expected Inter, Roboto, or Helvetica)");
}

function makeText(chars, size, font, color) {
  const t = figma.createText();
  t.fontName = font;
  t.fontSize = size;
  t.characters = chars;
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

async function buildDesign(payload) {
  if (!payload || !Array.isArray(payload.frames) || payload.frames.length === 0) {
    throw new Error("Payload contains no frames — run the pipeline first.");
  }
  const fonts = await loadFonts();
  const tokens = payload.tokens || {};
  const bg = colorByName(tokens, "color/background", "#ffffff");
  const textColor = colorByName(tokens, "color/text", "#111827");
  const brand = colorByName(tokens, "color/brand", "#2563eb");

  const page = figma.createPage();
  page.name = "PixelPilot — " + ((payload.project && payload.project.name) || "Import");
  figma.currentPage = page;

  const created = [];
  let y = 0;

  for (const frameSpec of payload.frames) {
    const frame = figma.createFrame();
    frame.name = String(frameSpec.name || "Frame");
    frame.resize(Number(frameSpec.width) || 1440, 400);
    frame.layoutMode = "VERTICAL";
    frame.primaryAxisSizingMode = "AUTO";
    frame.counterAxisSizingMode = "FIXED";
    frame.paddingTop = 72;
    frame.paddingBottom = 72;
    frame.paddingLeft = 96;
    frame.paddingRight = 96;
    frame.itemSpacing = 48;
    frame.fills = solid(frameSpec.background || bg);

    // Brand eyebrow with the project name.
    const eyebrow = makeText(
      (payload.project && payload.project.name) || "PixelPilot",
      14, fonts.bold, brand
    );
    frame.appendChild(eyebrow);

    for (const sectionSpec of frameSpec.sections || []) {
      const section = figma.createFrame();
      section.name = String(sectionSpec.name || "Section");
      section.layoutMode = "VERTICAL";
      section.primaryAxisSizingMode = "AUTO";
      section.counterAxisSizingMode = "FIXED";
      section.itemSpacing = 16;
      section.fills = [];
      section.clipsContent = false;

      const heading = makeText(String(sectionSpec.name || "Section"), 40, fonts.bold, textColor);
      heading.textAutoResize = "HEIGHT";
      section.appendChild(heading);
      heading.layoutAlign = "STRETCH";

      if (sectionSpec.body) {
        const body = makeText(String(sectionSpec.body), 16, fonts.regular, textColor);
        body.textAutoResize = "HEIGHT";
        body.opacity = 0.75;
        section.appendChild(body);
        body.layoutAlign = "STRETCH";
      }

      const labels = (payload.buttons || []).slice(0, 3);
      if (labels.length > 0) {
        const row = figma.createFrame();
        row.name = "Actions";
        row.layoutMode = "HORIZONTAL";
        row.primaryAxisSizingMode = "AUTO";
        row.counterAxisSizingMode = "AUTO";
        row.itemSpacing = 12;
        row.fills = [];
        for (const label of labels) {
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
        }
        section.appendChild(row);
      }

      frame.appendChild(section);
      section.layoutAlign = "STRETCH";
    }

    // Colour-token swatch strip from the manifest styles.
    const swatches = (tokens.colors || []).slice(0, 12);
    if (swatches.length > 0) {
      const strip = figma.createFrame();
      strip.name = "Colour tokens";
      strip.layoutMode = "HORIZONTAL";
      strip.primaryAxisSizingMode = "AUTO";
      strip.counterAxisSizingMode = "AUTO";
      strip.itemSpacing = 12;
      strip.fills = [];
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
        chip.resize(72, 72);
        chip.cornerRadius = 8;
        chip.fills = solid(token.value);
        chip.strokes = solid("#000000", 0.08);
        chip.strokeWeight = 1;
        cell.appendChild(chip);
        const caption = makeText(String(token.name).replace("color/", ""), 10, fonts.regular, textColor);
        caption.opacity = 0.7;
        cell.appendChild(caption);
        strip.appendChild(cell);
      }
      frame.appendChild(strip);
      strip.layoutAlign = "STRETCH";
    }

    // Typography specimen using the manifest font family.
    const family = tokens.font || "Inter";
    let specFont = fonts.regular;
    try {
      const candidate = { family: family, style: "Regular" };
      await figma.loadFontAsync(candidate);
      specFont = candidate;
    } catch (e) {
      /* keep the already-loaded fallback */
    }
    const specimen = figma.createFrame();
    specimen.name = "Typography";
    specimen.layoutMode = "VERTICAL";
    specimen.primaryAxisSizingMode = "AUTO";
    specimen.counterAxisSizingMode = "AUTO";
    specimen.itemSpacing = 8;
    specimen.fills = [];
    const big = makeText("Aa — " + family, 56, specFont, textColor);
    specimen.appendChild(big);
    const small = makeText("Body copy at 16px / headings at 40px, generated from the PixelPilot manifest.", 14, fonts.regular, textColor);
    small.opacity = 0.6;
    specimen.appendChild(small);
    frame.appendChild(specimen);
    specimen.layoutAlign = "STRETCH";

    page.appendChild(frame);
    frame.x = 0;
    frame.y = y;
    y += frame.height + 160;
    created.push(frame);
  }

  figma.viewport.scrollAndZoomIntoView(created);
  return created.length;
}

// ── Auto bridge: poll the local API for new payloads and render them
// without any clicks. The last rendered key lives in root plugin data,
// so Auto survives plugin restarts and never re-renders the same build.
const BRIDGE_KEY = "pixelpilot_bridge_key";
let autoTimer = null;

function autoStatus(text) {
  figma.ui.postMessage({ type: "auto-status", text: text });
}

async function autoPoll(base) {
  try {
    const last = figma.root.getPluginData(BRIDGE_KEY) || "";
    const url =
      base.replace(/\/+$/, "") +
      "/api/v1/figma/bridge/feed?since=" +
      encodeURIComponent(last);
    const response = await fetch(url);
    if (!response.ok) throw new Error("feed HTTP " + response.status);
    const feed = await response.json();
    if (!feed || !feed.key) {
      autoStatus("Auto: waiting for the first project…");
      return;
    }
    if (feed.key === last) {
      autoStatus("Auto: up to date — " + (feed.project_name || "project"));
      return;
    }
    const count = await buildDesign(feed.payload);
    figma.root.setPluginData(BRIDGE_KEY, feed.key);
    autoStatus(
      "Auto: built " + count + " frame(s) — " + (feed.project_name || "project"),
    );
    figma.notify(
      "PixelPilot auto: built " + count + " frame(s) from " +
        (feed.project_name || "the latest project"),
    );
  } catch (error) {
    autoStatus(
      "Auto error: " + (error && error.message ? error.message : String(error)),
    );
  }
}

function setAuto(enabled, base) {
  const target = base || DEFAULT_BASE;
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  if (enabled) {
    autoStatus("Auto: on — polling every 5s…");
    void autoPoll(target);
    autoTimer = setInterval(() => void autoPoll(target), 5000);
  } else {
    autoStatus("Auto: off");
  }
}

figma.ui.onmessage = async (msg) => {
  if (!msg) return;
  if (msg.type === "auto") {
    setAuto(Boolean(msg.enabled), msg.base);
    return;
  }
  if (msg.type !== "import") return;
  try {
    const response = await fetch(msg.url);
    if (!response.ok) {
      throw new Error("API returned " + response.status + " for " + msg.url);
    }
    const payload = await response.json();
    const count = await buildDesign(payload);
    if (payload && payload.project && payload.project.id && payload.manifest_version) {
      // Manual imports count as rendered too — Auto won't repeat them.
      figma.root.setPluginData(
        BRIDGE_KEY,
        payload.project.id + ":" + payload.manifest_version,
      );
    }
    figma.notify("PixelPilot: built " + count + " frame(s) on a new page");
    figma.closePlugin();
  } catch (error) {
    const detail = error && error.message ? error.message : String(error);
    figma.notify("PixelPilot import failed: " + detail, { error: true });
    const err = document.getElementById("err");
    if (err) {
      err.textContent = detail;
      err.style.display = "block";
    }
  }
};
