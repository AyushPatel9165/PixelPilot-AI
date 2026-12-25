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
    async setTextStyleIdAsync(id) {
      this.textStyleId = id;
    },
    // Real Figma instances clone the component subtree; mirror that so
    // per-instance text overrides are observable in tests.
    createInstance() {
      const inst = makeNode("INSTANCE");
      inst.name = this.name;
      inst.children = (this.children || []).map(cloneForInstance);
      return inst;
    },
  };
}

function cloneForInstance(node) {
  const copy = makeNode(node.type);
  copy.name = node.name;
  copy.characters = node.characters;
  copy.fills = node.fills;
  copy.width = node.width;
  copy.height = node.height;
  copy.children = (node.children || []).map(cloneForInstance);
  return copy;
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
  const registry = { variables: [], textStyles: [], images: [] };
  globalThis.figma = {
    root,
    currentPage: null,
    viewport: { scrollAndZoomIntoView() {} },
    loadFontAsync: async () => {},
    _test: registry,
    variables: {
      createVariableCollection(name) {
        return { name, modes: [{ modeId: "mode-1" }] };
      },
      createVariable(name, collection, type) {
        const v = {
          id: "var-" + name,
          name,
          type,
          values: {},
          setValueForMode(modeId, value) {
            this.values[modeId] = value;
          },
        };
        registry.variables.push(v);
        return v;
      },
      setBoundVariableForPaint(paint, key, variable) {
        return { ...paint, variableId: variable.name };
      },
    },
    createTextStyle() {
      const s = makeNode("TEXT_STYLE");
      s.id = "style-" + registry.textStyles.length;
      registry.textStyles.push(s);
      return s;
    },
    createImage(bytes) {
      registry.images.push(bytes);
      return { hash: "hash-" + registry.images.length };
    },
    base64Decode(data) {
      return new Uint8Array(Buffer.from(data, "base64"));
    },
    createNodeFromSvg(svg) {
      const n = makeNode("FRAME");
      n.svg = svg;
      return n;
    },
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

// ---- Captured-layout rendering (buildLayout) ----

function frameSpec(over = {}) {
  return {
    type: "FRAME",
    tag: "div",
    name: "Div",
    x: 0,
    y: 0,
    w: 100,
    h: 50,
    fill: "rgba(0, 0, 0, 0)",
    radius: "0px",
    border: "0px none rgb(0, 0, 0)",
    opacity: 1,
    style: { display: "block" },
    children: [],
    ...over,
  };
}

function textSpec(text, over = {}) {
  return {
    type: "TEXT",
    name: text.slice(0, 40),
    text,
    x: 0,
    y: 0,
    w: 200,
    h: 24,
    lines: 1,
    color: "rgb(17, 24, 39)",
    family: "Inter",
    size: 16,
    weight: 400,
    align: "left",
    lineHeight: 24,
    letterSpacing: 0,
    ...over,
  };
}

function cardSpec(title, body, y) {
  return frameSpec({
    tag: "div",
    name: "Card",
    x: 24,
    y,
    w: 320,
    h: 160,
    fill: "rgb(255, 255, 255)",
    radius: "12px",
    children: [
      frameSpec({
        tag: "h3",
        name: "H3",
        w: 280,
        h: 28,
        children: [textSpec(title, { size: 20, weight: 700, lineHeight: 28 })],
      }),
      frameSpec({
        tag: "p",
        name: "P",
        w: 280,
        h: 48,
        children: [textSpec(body, { lines: 2, w: 280, h: 48 })],
      }),
    ],
  });
}

function layoutPayload() {
  const root = frameSpec({
    tag: "body",
    name: "Body",
    w: 1440,
    h: 900,
    children: [
      frameSpec({
        tag: "header",
        name: "Header",
        w: 1440,
        h: 64,
        fill: "rgb(255, 255, 255)",
        children: [
          frameSpec({
            tag: "button",
            name: "Button",
            x: 1160,
            y: 16,
            w: 140,
            h: 32,
            fill: "rgb(37, 99, 235)",
            radius: "8px",
            style: {
              display: "flex",
              "flex-direction": "row",
              "column-gap": "8px",
              "justify-content": "space-between",
              "padding-top": "8px",
              "padding-right": "16px",
              "padding-bottom": "8px",
              "padding-left": "16px",
            },
            children: [textSpec("Sign in", { color: "rgb(255, 255, 255)", weight: 600 })],
          }),
          frameSpec({
            tag: "svg",
            name: "Svg",
            x: 24,
            y: 20,
            w: 24,
            h: 24,
            svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"></svg>',
          }),
        ],
      }),
      frameSpec({
        tag: "main",
        name: "Main",
        y: 64,
        w: 1440,
        h: 600,
        style: {
          display: "flex",
          "flex-direction": "column",
          "row-gap": "16px",
          "padding-top": "24px",
          "padding-bottom": "24px",
          "padding-left": "24px",
          "padding-right": "24px",
        },
        children: [
          cardSpec("Alpha", "alpha body", 24),
          cardSpec("Beta", "beta body", 200),
          cardSpec("Gamma", "gamma body", 376),
        ],
      }),
      frameSpec({
        tag: "img",
        name: "Img",
        x: 24,
        y: 700,
        w: 320,
        h: 180,
        image: { kind: "png", data: Buffer.from("fake-png").toString("base64") },
      }),
    ],
  });
  return {
    schema: "pixelpilot.figma-payload/1",
    project: { id: VALID_PID, name: "Northstar" },
    manifest_version: 3,
    tokens: {
      colors: [
        { name: "color/brand", value: "#2563eb" },
        { name: "color/background", value: "#ffffff" },
      ],
      font: "Inter",
    },
    buttons: [],
    frames: [{ name: "Desktop", width: 1440, background: "#ffffff", sections: [] }],
    layout: {
      frames: [{ name: "Desktop", width: 1440, height: 900, background: "rgb(255, 255, 255)", root }],
    },
  };
}

function findAll(node, pred, out = []) {
  if (!node) return out;
  if (pred(node)) out.push(node);
  for (const c of node.children || []) findAll(c, pred, out);
  return out;
}

test("buildLayout applies Auto Layout to flex frames without moving them", async () => {
  installMockFigma({ existingPages: [] });
  const report = await plugin.buildLayout(layoutPayload());
  const page = globalThis.figma.currentPage;

  assert.deepEqual(report.failed_operations, [], JSON.stringify(report.failed_operations));
  assert.equal(report.status, "completed");
  assert.equal(report.auto_layout_status, "applied");
  assert.equal(report.frames_created.length, 1);
  assert.equal(report.frames_created[0].width, 1440);
  assert.equal(report.frames_created[0].auto_layout_applied, true);

  const [button] = findAll(page, (n) => n.type === "COMPONENT" && n.name.startsWith("Button"));
  assert.ok(button, "button component exists");
  assert.equal(button.layoutMode, "HORIZONTAL");
  assert.equal(button.itemSpacing, 8);
  assert.equal(button.primaryAxisAlignItems, "SPACE_BETWEEN");
  assert.equal(button.paddingLeft, 16);
  // Auto Layout must never move captured elements.
  assert.equal(button.x, 1160);
  assert.equal(button.y, 16);

  const [main] = findAll(page, (n) => n.name === "Main");
  assert.equal(main.layoutMode, "VERTICAL");
  assert.equal(main.itemSpacing, 16);
});

test("buildLayout binds semantic colour variables, text styles and image paint", async () => {
  installMockFigma({ existingPages: [] });
  const report = await plugin.buildLayout(layoutPayload());
  const page = globalThis.figma.currentPage;
  const registry = globalThis.figma._test;

  assert.equal(report.status, "completed");

  // rgb(37, 99, 235) is manifest token color/brand -> variable named "brand".
  assert.ok(registry.variables.some((v) => v.name === "brand"));
  const [button] = findAll(page, (n) => n.type === "COMPONENT" && n.name.startsWith("Button"));
  assert.equal(button.fills[0].variableId, "brand");

  // Text styles were created and applied to at least one text node.
  assert.ok(registry.textStyles.length >= 1);
  const texts = findAll(page, (n) => n.type === "TEXT");
  assert.ok(texts.some((t) => t.textStyleId));
  const withMetrics = texts.find((t) => t.characters === "Sign in");
  assert.deepEqual(withMetrics.lineHeight, { value: 24, unit: "PIXELS" });

  // Raster image spec became an IMAGE fill via createImage.
  assert.equal(registry.images.length, 1);
  const [imgNode] = findAll(page, (n) => Array.isArray(n.fills) && n.fills.some((f) => f.type === "IMAGE"));
  assert.ok(imgNode, "image-filled node exists");
  assert.equal(imgNode.fills[0].imageHash, "hash-1");
});

test("buildLayout instances structurally repeating cards with text overrides", async () => {
  installMockFigma({ existingPages: [] });
  const report = await plugin.buildLayout(layoutPayload());
  const page = globalThis.figma.currentPage;

  assert.equal(report.status, "completed");
  // Three identical-structure cards -> one master component + two instances.
  assert.equal(report.instances_created, 2);
  assert.ok(report.components_created >= 2);

  const instances = findAll(page, (n) => n.type === "INSTANCE");
  assert.equal(instances.length, 2);
  const betaTexts = findAll(
    instances.find((n) => n.name.startsWith("Card · Beta")),
    (n) => n.type === "TEXT"
  ).map((t) => t.characters);
  assert.deepEqual(betaTexts, ["Beta", "beta body"]);
  const gammaTexts = findAll(
    instances.find((n) => n.name.startsWith("Card · Gamma")),
    (n) => n.type === "TEXT"
  ).map((t) => t.characters);
  assert.deepEqual(gammaTexts, ["Gamma", "gamma body"]);
});

test("buildLayout uses clear layer names for landmarks and content", async () => {
  installMockFigma({ existingPages: [] });
  await plugin.buildLayout(layoutPayload());
  const page = globalThis.figma.currentPage;

  const names = findAll(page, (n) => n.name).map((n) => n.name);
  assert.ok(names.includes("Header"));
  assert.ok(names.includes("Main"));
  assert.ok(names.some((n) => n.startsWith("Button · Sign in")));
  assert.ok(names.some((n) => n.startsWith("Card · Alpha")));
  assert.ok(names.some((n) => n === "Image"));
});
