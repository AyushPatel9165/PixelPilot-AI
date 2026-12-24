import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const plugin = require("./code.js");

function makeNode(type) {
  return {
    type,
    id: `${type}-${Math.random().toString(36).slice(2, 8)}`,
    name: "",
    children: [],
    width: 0,
    height: 400,
    appendChild(child) {
      this.children.push(child);
    },
    resize(w, h) {
      this.width = w;
      this.height = h;
    },
    createInstance() {
      return makeNode("INSTANCE");
    },
  };
}

function installMockFigma({ existingPages = [], failFrameName = null } = {}) {
  const root = {
    name: "Test Destination File",
    children: existingPages.map((name) => ({ name })),
    pluginData: {},
    getPluginData(k) {
      return this.pluginData[k] || "";
    },
    setPluginData(k, v) {
      this.pluginData[k] = v;
    },
  };
  globalThis.figma = {
    root,
    currentPage: null,
    viewport: { scrollAndZoomIntoView() {} },
    loadFontAsync: async () => {},
    createPage() {
      const page = makeNode("PAGE");
      root.children.push(page);
      return page;
    },
    createFrame() {
      const frame = makeNode("FRAME");
      const origResize = frame.resize.bind(frame);
      frame.resize = (w, h) => {
        if (failFrameName && frame.name === failFrameName) {
          throw new Error("Simulated frame failure");
        }
        origResize(w, h);
      };
      return frame;
    },
    createComponent: () => makeNode("COMPONENT"),
    createText: () => makeNode("TEXT"),
    createRectangle: () => makeNode("RECTANGLE"),
  };
  return root;
}

const VALID_PID = "11111111-2222-4333-8444-555555555555";

const SAMPLE_PAYLOAD = {
  schema: "pixelpilot.figma-payload/1",
  generated_at: "2026-12-24T00:00:00Z",
  project: { id: VALID_PID, name: "Northstar" },
  tokens: {
    colors: [
      { name: "color/background", value: "#ffffff" },
      { name: "color/text", value: "#111827" },
      { name: "color/brand", value: "#2563eb" },
    ],
    font: "Inter",
  },
  buttons: ["Get started", "Learn more"],
  frames: [
    { name: "Home", width: 1440, background: "#ffffff", sections: [{ name: "Hero", body: "Welcome" }] },
    { name: "Home · Tablet", width: 768, background: "#ffffff", sections: [{ name: "Hero", body: "Welcome" }] },
    { name: "Home · Mobile", width: 390, background: "#ffffff", sections: [{ name: "Hero", body: "Welcome" }] },
  ],
  manifest_version: 2,
};

test("validateProjectId and validateApiBase enforce UUID and local origin", () => {
  assert.equal(plugin.validateProjectId(VALID_PID), VALID_PID);
  assert.throws(() => plugin.validateProjectId("not-a-uuid"));
  assert.equal(plugin.validateApiBase("http://localhost:8000/"), "http://localhost:8000");
  assert.equal(plugin.validateApiBase("http://127.0.0.1:8000"), "http://127.0.0.1:8000");
  assert.throws(() => plugin.validateApiBase("https://evil.example"));
  assert.equal(
    plugin.buildImportUrl("http://localhost:8000", VALID_PID),
    `http://localhost:8000/api/v1/projects/${VALID_PID}/figma/payload`
  );
});

test("validatePayload checks schema, project match, version, and frames", () => {
  assert.doesNotThrow(() => plugin.validatePayload(SAMPLE_PAYLOAD, VALID_PID));
  assert.throws(() => plugin.validatePayload({ ...SAMPLE_PAYLOAD, schema: "bad/0" }, VALID_PID));
  assert.throws(() => plugin.validatePayload(SAMPLE_PAYLOAD, "99999999-2222-4333-8444-555555555555"));
  assert.throws(() => plugin.validatePayload({ ...SAMPLE_PAYLOAD, frames: [] }, VALID_PID));
  assert.throws(() =>
    plugin.validatePayload({ ...SAMPLE_PAYLOAD, frames: [{ name: "Bad", width: 0 }] }, VALID_PID)
  );
});

test("computeUniquePageName never collides with existing pages", () => {
  assert.equal(
    plugin.computeUniquePageName(["Page 1"], "Northstar", 2),
    "PixelPilot — Northstar (v2)"
  );
  assert.equal(
    plugin.computeUniquePageName(["PixelPilot — Northstar (v2)"], "Northstar", 2),
    "PixelPilot — Northstar (v2) — run 2"
  );
});

test("buildDesign creates Desktop, Tablet, Mobile frames and reusable button components", async () => {
  const root = installMockFigma({ existingPages: ["Existing User Page"] });
  const report = await plugin.buildDesign(SAMPLE_PAYLOAD, VALID_PID);

  assert.equal(report.status, "completed");
  assert.equal(report.file_name, "Test Destination File");
  assert.equal(report.page_name, "PixelPilot — Northstar (v2)");
  assert.equal(root.children[0].name, "Existing User Page");
  assert.deepEqual(
    report.frames_created.map((f) => f.width),
    [1440, 768, 390]
  );
  assert.equal(report.components_created, 2);
  assert.equal(report.instances_created, 6);
  assert.equal(report.sections_created, 3);
  assert.equal(report.auto_layout_status, "applied");
  assert.ok(report.nodes_created > 20);
  assert.equal(report.failed_operations.length, 0);
});

test("buildDesign reports partial status cleanly when one frame fails", async () => {
  installMockFigma({ failFrameName: "Home · Mobile" });
  const report = await plugin.buildDesign(SAMPLE_PAYLOAD, VALID_PID);

  assert.equal(report.status, "partial");
  assert.equal(report.frames_created.length, 2);
  assert.equal(report.failed_operations.length, 1);
  assert.match(report.failed_operations[0], /Home · Mobile/);
});
