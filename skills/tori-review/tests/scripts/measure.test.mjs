// Mirrors scripts/measure.mjs (convention 7). Exercises probe.js and backbone.css in real Chromium.
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchBrowser } from "../../../tori-design/scripts/browser.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const MEASURE = join(HERE, "../../scripts/measure.mjs");
const BACKBONE = join(HERE, "../../../tori-design/resources/backbone.css");
const runMeasure = (...args) => spawnSync("node", [MEASURE, ...args], { encoding: "utf8" });

test("backbone.css showcase renders with zero hard-line and zero backdrop-bounds findings on desktop and phone", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-backbone-"));
  const html = join(dir, "index.html");
  const cssHref = pathToFileURL(BACKBONE).href;
  writeFileSync(
    html,
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <link rel="stylesheet" href="${cssHref}" />
  <style>
    body { padding: 24px; display: flex; flex-direction: column; gap: 24px; font-size: var(--t-body); }
    .shell { padding: 16px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .card { padding: 16px; border-radius: 16px; display: flex; flex-direction: column; gap: 12px; }
    .tile { padding: 12px; border-radius: 8px; }
    .dialog { padding: 16px; border-radius: 16px; }
    .floating { padding: 16px; border-radius: 12px; }
    .dock { padding: 12px 16px; border-radius: 16px; display: flex; gap: 12px; }
    .action { min-height: 44px; min-width: 44px; padding: 12px 16px; border-radius: 12px; border: 0; font-family: var(--font-display); font-size: var(--t-label); font-weight: 500; color: var(--primary-foreground); transition: opacity var(--duration-fast) var(--ease-out-quart); }
    .secondary { min-height: 44px; min-width: 44px; padding: 12px 16px; border-radius: 12px; border: 1px solid var(--border-subtle); font-family: var(--font-display); font-size: var(--t-label); font-weight: 500; color: var(--ink-primary); transition: opacity var(--duration-fast) var(--ease-out-quart); }
    h1 { margin: 0; font-size: var(--t-title); font-weight: 500; }
    p { margin: 0; font-size: var(--t-body); color: var(--ink-soft); }
    @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="surface-shell shell">
    <h1 class="display">Sanctuary</h1>
    <button class="accent-fill action" type="button">Start focus</button>
  </header>
  <main class="grid">
    <section class="surface-card card">
      <div class="surface-item tile"><p>First session</p></div>
    </section>
    <section class="surface-card card">
      <div class="surface-item tile"><p>Second session</p></div>
    </section>
  </main>
  <section class="surface-dialog dialog"><p>Quiet modal surface</p></section>
  <aside class="surface-floating floating"><p>Popover notice</p></aside>
  <nav class="glass dock" aria-label="Primary">
    <button class="surface-control secondary" type="button">Today</button>
    <button class="surface-control secondary" type="button">Archive</button>
  </nav>
</body>
</html>\n`,
  );

  const deskJson = join(dir, "desktop.json");
  const desk = runMeasure(html, "--width", "1440", "--height", "900", "--fail-on", "hl", "--json", deskJson);
  assert.equal(desk.status, 0, desk.stdout + desk.stderr);
  const deskReport = JSON.parse(readFileSync(deskJson, "utf8"));
  assert.equal(deskReport.findings.filter((f) => f.hl).length, 0);
  assert.equal(deskReport.findings.filter((f) => f.id === "surface.backdrop-bounds").length, 0);

  const phoneJson = join(dir, "phone.json");
  const phone = runMeasure(html, "--width", "390", "--height", "844", "--touch", "--fail-on", "hl", "--json", phoneJson);
  assert.equal(phone.status, 0, phone.stdout + phone.stderr);
  const phoneReport = JSON.parse(readFileSync(phoneJson, "utf8"));
  assert.equal(phoneReport.findings.filter((f) => f.hl).length, 0);
  assert.equal(phoneReport.findings.filter((f) => f.id === "surface.backdrop-bounds").length, 0);
});

test("probe.js flags rendered violations, --fail-on hl exits 2, and --contract suppresses deviations", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-probe-bad-"));
  const html = join(dir, "bad.html");
  const outJson = join(dir, "bad.json");
  writeFileSync(
    html,
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <style>
    body { background: #101828; color: #e8edf5; font-family: sans-serif; padding: 16px; }
    .tiny { border-radius: 2px; background: #1e293b; padding: 8px; font-size: 8px; }
    .outer { -webkit-backdrop-filter: blur(28px) saturate(1.8); backdrop-filter: blur(28px) saturate(1.8); padding: 16px; }
    .inner { -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); padding: 8px; }
    .mini-btn { width: 16px; height: 16px; padding: 0; border: 0; background: #e8a44a; color: #101828; }
  </style>
</head>
<body>
  <div class="tiny" title="Tooltip text">Too small</div>
  <div class="outer"><div class="inner">Nested blur</div></div>
  <button class="mini-btn" type="button">🚀</button>
  <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" width="16" height="16" />
</body>
</html>\n`,
  );

  const res = runMeasure(html, "--no-tab", "--fail-on", "hl", "--json", outJson);
  assert.equal(res.status, 2, res.stdout + res.stderr);
  const report = JSON.parse(readFileSync(outJson, "utf8"));
  const ids = new Set(report.findings.map((f) => f.id));
  for (const expected of [
    "icon.emoji",
    "shape.radius-under-4",
    "size.text-below-floor",
    "surface.backdrop-bounds",
    "surface.nested-blur",
    "access.dom-title",
    "access.img-no-alt",
    "access.small-target",
  ]) {
    assert.ok(ids.has(expected), `expected ${expected} in ${[...ids].join(", ")}`);
  }

  // Contract suppressing every emitted HL ID allows --fail-on hl to exit 0
  const hlIds = [...new Set(report.findings.filter((f) => f.hl).map((f) => f.id))];
  const contract = join(dir, "design-contract.md");
  writeFileSync(contract, `# Design contract\n\n## Deviations\n${hlIds.map((id) => `${id}: any | test fixture`).join("\n")}\n`);
  const suppressed = runMeasure(html, "--no-tab", "--contract", contract, "--fail-on", "hl");
  assert.equal(suppressed.status, 0, suppressed.stdout + suppressed.stderr);
  assert.match(suppressed.stdout, /suppressed by contract deviation:/);
});

// Renders `body` and returns the set of finding IDs (no Tab walk, so the run stays fast).
function measureIds(body, { head = "", htmlAttrs = 'lang="en"', args = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-probe-"));
  const html = join(dir, "page.html");
  const out = join(dir, "page.json");
  writeFileSync(html, `<!doctype html>\n<html ${htmlAttrs}>\n<head><meta charset="utf-8" /><style>body { background: #101828; color: #e8edf5; font: 16px sans-serif; }</style>${head}</head>\n<body>${body}</body>\n</html>\n`);
  const res = runMeasure(html, "--no-tab", "--json", out, ...args);
  assert.equal(res.status, 0, res.stdout + res.stderr);
  return { ids: new Set(JSON.parse(readFileSync(out, "utf8")).findings.map((f) => f.id)), stdout: res.stdout };
}

test("rtl.*: Arabic tracking, mixed digits, missing dir, dir=auto cells and mirrored text; a clean Arabic page passes", () => {
  const { ids } = measureIds(`<p style="letter-spacing: 0.1em">مرحبا بكم</p><p>3 و ٣</p><table><tr><td dir="auto">x</td></tr></table><div style="transform: scaleX(-1)">mirrored words</div>`);
  for (const id of ["rtl.arabic-letter-spacing", "rtl.mixed-digits", "rtl.root-attrs", "rtl.dir-auto-table", "rtl.scale-x-mirror"]) assert.ok(ids.has(id), `${id} missing in ${[...ids]}`);
  const clean = measureIds(`<p style="margin-inline-start: 8px">مرحبا بكم ٣</p>`, { htmlAttrs: 'lang="ar" dir="rtl"' }).ids;
  assert.deepEqual([...clean].filter((id) => id.startsWith("rtl.")), []);
  assert.ok(measureIds("<p>Hello</p>", { args: ["--rtl"] }).ids.has("rtl.root-attrs"));
});

test("near-miss edges, unhung quotes, wrapped labels, linear ramps and untinted shadows; the clean twin passes", () => {
  const page = (ok) => `
    <style>
      body { margin: 0; } p, blockquote { margin: 16px 0; padding: 0 40px; }
      .off { padding-inline-start: ${ok ? 40 : 42}px; }
      blockquote { text-indent: ${ok ? "-0.4em" : "0"}; }
      .btn { width: ${ok ? "auto" : "90px"}; padding: 8px; border: 0; background: #2a3a5a; color: #e8edf5; font-size: 16px; white-space: ${ok ? "nowrap" : "normal"}; }
      .banner { margin: 24px 40px; padding: 24px; background: oklch(0.75 0.15 70); color: #101828; }
      .chip { padding: 8px; background: oklch(0.8 0.1 70); box-shadow: 0 8px 24px ${ok ? "oklch(0.35 0.08 70 / 0.4)" : "rgb(0 0 0 / 0.4)"}; }
      .ramp { height: 40px; background: linear-gradient(#1c2f50, ${ok ? "color-mix(in oklab, #1c2f50, #070e1a 16%) 25%, color-mix(in oklab, #1c2f50, #070e1a) 50%, color-mix(in oklab, #1c2f50, #070e1a 84%) 75%," : ""} #070e1a); }
    </style>
    <p>On the forty line</p><p class="off">Maybe two pixels off</p>
    <blockquote>“A quote at the start of a block”</blockquote>
    <p><button class="btn" type="button">Save all my changes</button></p>
    <div class="banner"><span class="chip">Chip</span></div><div class="ramp"></div>`;
  const NEW = ["space.near-miss-edge", "type.unhung-quote", "type.wrapped-control-label", "surface.linear-ramp", "surface.untinted-shadow"];
  const bad = measureIds(page(false), { args: ["--no-discover"] });
  for (const id of NEW) assert.ok(bad.ids.has(id), `${id} missing in ${[...bad.ids]}`);
  assert.match(bad.stdout, /alignment lines: \d+ start edges at /);
  const good = measureIds(page(true), { args: ["--no-discover"] }).ids;
  assert.deepEqual(NEW.filter((id) => good.has(id)), []);
});

test("access.weak-focus-ring and access.focus-obscured on the Tab walk; a 2px accent ring in view passes", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-focus-"));
  const walk = (body) => {
    const html = join(dir, "page.html");
    const out = join(dir, "page.json");
    writeFileSync(html, `<!doctype html><html lang="en"><head><meta charset="utf-8" /><style>body { background: #101828; color: #e8edf5; font: 16px sans-serif; } a { display: inline-block; padding: 12px; color: #e8edf5; }</style></head><body>${body}</body></html>`);
    const res = runMeasure(html, "--no-discover", "--json", out);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    return new Set(JSON.parse(readFileSync(out, "utf8")).findings.map((f) => f.id));
  };
  const bad = walk(`<style>a:focus-visible { outline: 1px solid #1a2436; }</style><a href="#a">Faint ring</a>
    <div style="position: fixed; inset: 0 0 auto 0; height: 160px; background: #101828"></div><a href="#b" style="position: absolute; top: 60px">Under the bar</a>`);
  assert.ok(bad.has("access.weak-focus-ring"), [...bad].join(", "));
  assert.ok(bad.has("access.focus-obscured"), [...bad].join(", "));
  const good = walk(`<style>a:focus-visible { outline: 2px solid #ffc98a; outline-offset: 2px; }</style><a href="#a">Clear ring</a>`);
  assert.ok(!good.has("access.weak-focus-ring") && !good.has("access.focus-obscured"), [...good].join(", "));
});

test("access.contrast pixel-samples text over gradients and glass", () => {
  const bad = measureIds(`<div style="background: linear-gradient(90deg, #fff, #ffe9a8); padding: 24px"><p style="color: #f4f4f4">Light text on a bright wash</p></div>`);
  assert.ok(bad.ids.has("access.contrast"), [...bad.ids].join(", "));
  const good = measureIds(`<div style="background: linear-gradient(90deg, #0b1020, #1a2240); padding: 24px"><p style="color: #fff">White text on a dark wash</p></div>`);
  assert.ok(!good.ids.has("access.contrast"), [...good.ids].join(", "));
  const glass = (wash, ink) => measureIds(`<div style="background: ${wash}; padding: 40px"><div style="backdrop-filter: blur(12px); background: rgb(255 255 255 / 0.08); padding: 16px"><p style="color: ${ink}">Frosted card text</p></div></div>`).ids.has("access.contrast");
  assert.equal(glass("#f6f6f6", "#ffffff"), true);
  assert.equal(glass("#0b1020", "#ffffff"), false);
});

const OVERLAY = (restore) => `<button id="open" aria-haspopup="dialog" aria-controls="sheet">Open</button>
<div id="sheet" role="dialog" hidden><input id="field" aria-label="Name" /></div>
<script>
  const sheet = document.getElementById("sheet"), open = document.getElementById("open");
  open.onclick = () => { sheet.hidden = false; document.getElementById("field").focus(); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !sheet.hidden) { sheet.hidden = true; ${restore ? "open.focus();" : "document.activeElement.blur();"} } });
</script>`;

test("trigger auto-discovery: an overlay that loses focus on Escape fails, one that restores it and tabs pass", () => {
  const bad = measureIds(OVERLAY(false));
  assert.ok(bad.ids.has("access.focus-not-restored"), [...bad.ids].join(", "));
  assert.match(bad.stdout, /triggers: 1 discovered, 1 tested, 0 skipped/);
  assert.ok(!measureIds(OVERLAY(true)).ids.has("access.focus-not-restored"));
  const tabs = measureIds(`<div role="tablist"><button role="tab" aria-selected="true">One</button><button role="tab" aria-selected="false">Two</button></div>`);
  assert.ok(!tabs.ids.has("access.focus-not-restored"));
  assert.match(tabs.stdout, /triggers: 2 discovered, 2 tested/);
  assert.doesNotMatch(measureIds(OVERLAY(false), { args: ["--no-discover"] }).stdout, /triggers:/);
});

test("layout.cls: a banner that pushes content down after load is reported", () => {
  const content = `<main><p style="height: 600px">Content</p></main>`;
  const shifted = measureIds(`<div id="slot"></div>${content}<script>setTimeout(() => { document.getElementById("slot").style.height = "200px"; }, 300);</script>`, { args: ["--no-discover"] });
  assert.ok(shifted.ids.has("layout.cls"), shifted.stdout);
  assert.ok(!measureIds(content, { args: ["--no-discover"] }).ids.has("layout.cls"));
});

test("--compare-skeleton: matched regions within 1px pass, an 8px move fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-skeleton-"));
  const page = (top) => `<!doctype html><html lang="en"><head><meta charset="utf-8" /></head><body style="margin:0"><main data-slot="list" style="margin-top: ${top}px; height: 300px">List</main></body></html>`;
  writeFileSync(join(dir, "same.html"), page(40));
  writeFileSync(join(dir, "moved.html"), page(48));
  const loaded = (skeleton) => {
    const html = join(dir, "loaded.html");
    writeFileSync(html, page(40));
    const out = join(dir, "loaded.json");
    const res = runMeasure(html, "--no-tab", "--no-discover", "--compare-skeleton", join(dir, skeleton), "--json", out);
    assert.equal(res.status, 0, res.stdout + res.stderr);
    return new Set(JSON.parse(readFileSync(out, "utf8")).findings.map((f) => f.id));
  };
  assert.ok(!loaded("same.html").has("layout.skeleton-shift"));
  assert.ok(loaded("moved.html").has("layout.skeleton-shift"));
});

test("--matrix runs four contexts and applies the contract's theme-attribute", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-matrix-"));
  const html = join(dir, "page.html");
  writeFileSync(html, `<!doctype html><html lang="en"><head><meta charset="utf-8" /><style>.dark-only { display: none; } [data-theme="dark"] .dark-only { display: block; }</style></head><body><p>Plain</p><p class="dark-only">A seamless night</p></body></html>`);
  const contract = join(dir, "design-contract.md");
  writeFileSync(contract, "# Design contract\n\n## Files\ntheme-attribute: data-theme=light|dark\n");
  const out = join(dir, "matrix.json");
  const res = runMeasure(html, "--matrix", "--no-tab", "--no-discover", "--contract", contract, "--json", out, "--shot", join(dir, "look.png"));
  assert.equal(res.status, 0, res.stdout + res.stderr);
  const { runs } = JSON.parse(readFileSync(out, "utf8"));
  assert.deepEqual(runs.map((r) => `${r.run.width} ${r.run.scheme}`), ["1440 light", "1440 dark", "390 light", "390 dark"]);
  assert.deepEqual(runs.map((r) => r.findings.some((f) => f.id === "copy.hype-word")), [false, true, false, true]);
  assert.match(res.stdout, /matrix: /);
  for (const width of [1440, 390]) assert.ok(existsSync(join(dir, `look-${width}.png`)), `no ${width} sheet`);
  assert.match(res.stdout, /already printed for an earlier view/);
});

test("color.base-chroma flags a jarring ground; layout.alignment-lines flags a lone edge just off a shared line", () => {
  const page = (ground, off) => `<style>body { margin: 0; background: ${ground}; color: #101828; } p { margin: 16px 0; padding: 0 40px; } .off { padding-inline-start: ${off}px; }</style>
    <p>One on the forty line</p><p>Two on the forty line</p><p class="off">Edge beside the line</p>`;
  const bad = measureIds(page("oklch(0.6 0.15 250)", 46), { args: ["--no-discover"] }).ids;
  assert.ok(bad.has("color.base-chroma") && bad.has("layout.alignment-lines"), [...bad].join(", "));
  const good = measureIds(page("oklch(0.6 0.02 250)", 40), { args: ["--no-discover"] }).ids;
  assert.ok(!good.has("color.base-chroma") && !good.has("layout.alignment-lines"), [...good].join(", "));
});

test("icon.stroke-off-range flags a Lucide icon at stroke 2 and passes 1.75", () => {
  const icon = (w) => `<svg class="lucide lucide-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}"><path d="M20 6 9 17l-5-5"/></svg>`;
  assert.ok(measureIds(icon(2), { args: ["--no-discover"] }).ids.has("icon.stroke-off-range"));
  assert.ok(!measureIds(icon(1.75), { args: ["--no-discover"] }).ids.has("icon.stroke-off-range"));
});

test("color.one-primary flags two primary fills or a hero pill; shape.mixed-corners flags a square card among rounded ones", () => {
  const page = (second, pill, square) => `<style>
      body { margin: 0; padding: 24px; font: 16px sans-serif; color: #101828; }
      .lit { padding: 12px 16px; background: #2a3a5a; color: #fff; border: 0; border-radius: 12px; }
      .pill { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #dde6f5; margin-bottom: 8px; }
      .grid { display: flex; gap: 16px; margin-top: 24px; } .card { padding: 16px; background: #eef2fa; border-radius: 12px; }
      .card.sq { border-radius: ${square ? 0 : 12}px; }
    </style>${pill ? '<div class="pill">New: shiny things</div>' : ""}<h1>Title</h1>
    <button class="lit" type="button">Start</button>${second ? '<button class="lit" type="button">Also start</button>' : ""}
    <div class="grid"><div class="card">One</div><div class="card">Two</div><div class="card sq">Three</div></div>`;
  const bad = measureIds(page(true, false, true), { args: ["--no-discover"] }).ids;
  assert.ok(bad.has("color.one-primary") && bad.has("shape.mixed-corners"), [...bad].join(", "));
  assert.ok(measureIds(page(false, true, false), { args: ["--no-discover"] }).ids.has("color.one-primary"));
  const good = measureIds(page(false, false, false), { args: ["--no-discover"] }).ids;
  assert.ok(!good.has("color.one-primary") && !good.has("shape.mixed-corners"), [...good].join(", "));
});

test("primitive.double-close flags a dialog with both ✕ and Cancel, and passes one close", () => {
  const dialog = (buttons) => `<button id="open" aria-haspopup="dialog" aria-controls="sheet">Open</button>
    <div id="sheet" role="dialog" hidden>${buttons}</div>
    <script>document.getElementById("open").onclick = () => { document.getElementById("sheet").hidden = false; };</script>`;
  const bad = measureIds(dialog('<button type="button" aria-label="Close">✕</button><button type="button">Cancel</button>'));
  assert.ok(bad.ids.has("primitive.double-close"), [...bad.ids].join(", "));
  const good = measureIds(dialog('<button type="button" aria-label="Close">✕</button><button type="button">Save</button>'));
  assert.ok(!good.ids.has("primitive.double-close"), [...good.ids].join(", "));
});

test("surface.hover-faint flags a 3% to 4% hover and passes one that doubles the fill", () => {
  const page = (hover) => `<style>body { background: #101828; padding: 24px; } button { padding: 12px 16px; border: 0; color: #e8edf5; font-size: 16px; background: rgb(255 255 255 / 0.03); } button:hover { background: rgb(255 255 255 / ${hover}); }</style><button id="b" type="button">Hover me</button>`;
  const run = (hover) => measureIds(page(hover), { args: ["--no-discover", "--hover", "#b"] }).ids;
  assert.ok(run(0.04).has("surface.hover-faint"));
  assert.ok(!run(0.08).has("surface.hover-faint"));
});

test("motion.no-press-feedback flags a button that only reacts on release, and passes one that reacts on press without firing it", () => {
  const button = (style) => `<style>button { width: 120px; height: 48px; background: #24324a; color: #fff; border: 0; } button:hover { background: #2c3c58; } ${style}</style><button type="button" onclick="document.title='fired'; this.remove()">Save draft</button>`;
  for (const args of [[], ["--touch", "--width", "390", "--height", "844"]]) {
    assert.ok(measureIds(button(""), { args }).ids.has("motion.no-press-feedback"), args.join(" "));
    assert.ok(!measureIds(button("button:active { transform: scale(0.97); }"), { args }).ids.has("motion.no-press-feedback"), args.join(" "));
  }
});

test("shell.dock-overflow flags six destinations in a phone dock, and passes five or a desktop nav", () => {
  const dock = (n) => `<nav aria-label="Primary" style="position:fixed;inset:auto 8px 8px;display:flex">${Array.from({ length: n }, (_, i) => `<a href="#${i}" style="width:56px;height:48px">Tab</a>`).join("")}</nav>`;
  const phone = ["--touch", "--width", "390", "--height", "844"];
  assert.ok(measureIds(dock(6), { args: phone }).ids.has("shell.dock-overflow"));
  assert.ok(!measureIds(dock(5), { args: phone }).ids.has("shell.dock-overflow"));
  assert.ok(!measureIds(dock(6)).ids.has("shell.dock-overflow"));
});

test("backbone.css: sheets cross-fade under reduced motion, glass goes solid for the app switch and more contrast, sizes hold in compact", async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent('<div class="glass">Dock</div><div class="surface-dialog sheet-up" data-state="open">Sheet</div>');
    await page.addStyleTag({ path: BACKBONE });
    const read = () => page.evaluate(() => {
      const [glass, sheet] = [".glass", ".sheet-up"].map((q) => getComputedStyle(document.querySelector(q)));
      const sizes = ["title", "body", "label", "fine"].map((name) => {
        const el = Object.assign(document.createElement("i"), { style: `font-size: var(--t-${name})` });
        document.body.append(el);
        const size = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10;
        el.remove();
        return size;
      });
      return { blur: glass.backdropFilter, fill: glass.backgroundColor, animation: sheet.animationName, duration: sheet.animationDuration, sizes };
    });
    const attr = (name, value) => page.evaluate(([n, v]) => (v === null ? document.documentElement.removeAttribute(n) : document.documentElement.setAttribute(n, v)), [name, value]);

    const plain = await read();
    assert.match(plain.blur, /blur/);
    assert.notEqual(plain.animation, "calm-in");
    assert.deepEqual(plain.sizes, [27, 16, 14, 12]);

    await attr("data-density", "compact");
    assert.deepEqual((await read()).sizes, [27, 16, 14, 12]);
    await attr("data-density", null);

    await attr("data-transparency", "reduced");
    assert.equal((await read()).blur, "none");
    await attr("data-transparency", null);

    await attr("data-motion", "reduced");
    assert.equal((await read()).animation, "calm-in");
    await attr("data-motion", null);

    await page.emulateMedia({ contrast: "more", reducedMotion: "reduce" });
    const calm = await read();
    assert.equal(calm.blur, "none");
    assert.doesNotMatch(calm.fill, /\/ 0?\.\d|rgba\(.*, 0?\.\d+\)/);
    assert.deepEqual([calm.animation, calm.duration], ["calm-in", "0.15s"]);
  } finally {
    await browser.close();
  }
});

const ids = (html, args = []) => measureIds(html, { args }).ids;

// An async server and child: spawnSync would block the server it has to answer.
async function serve(routes) {
  const server = createServer((req, res) => {
    const [type, body, wait = 0] = routes[req.url] ?? ["text/plain", ""];
    setTimeout(() => res.writeHead(200, { "content-type": type }).end(body), wait);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}
const measureUrl = (...args) => new Promise((done) => execFile("node", [MEASURE, ...args], (error, stdout, stderr) => done({ status: error ? error.code : 0, stdout, stderr })));

test("--slow: a late image that pushes a button down names it, and a sized one passes", async () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="120"><rect width="300" height="120"/></svg>';
  const run = async (size) => {
    const page = `<!doctype html><html lang="en"><meta charset="utf-8"><body><img src="/i.svg" alt=""${size}><br><button type="button">Save</button></body></html>`;
    const site = await serve({ "/": ["text/html", page], "/i.svg": ["image/svg+xml", svg, 300] });
    try {
      return await measureUrl(site.url, "--slow", "--no-discover", "--no-tab", "--fail-on", "layout.control-moved");
    } finally {
      site.close();
    }
  };
  const bad = await run("");
  assert.equal(bad.status, 2, bad.stdout + bad.stderr);
  assert.match(bad.stdout, /layout\.control-moved/);
  const good = await run(' width="300" height="120"');
  assert.equal(good.status, 0, good.stdout + good.stderr);
});

test("layout.late-shift: a banner 900ms after a click is reported, content shown at once is not", () => {
  const page = (wait) => `<button id="b" type="button">More</button><div id="slot"></div><p>Rest of the page</p><script>b.onclick = () => setTimeout(() => { slot.style.height = "120px"; }, ${wait});</script>`;
  assert.ok(ids(page(900), ["--click", "#b"]).has("layout.late-shift"));
  assert.ok(!ids(page(0), ["--click", "#b"]).has("layout.late-shift"));
});

test("motion.restarts: a keyframe sheet jumps when closed mid-opening, a transition sheet does not", () => {
  const page = (css) => `<style>#sheet { position: fixed; inset: auto 0 0; height: 400px; background: #222; } #sheet[data-state="closed"] { pointer-events: none; } ${css}</style>
<button id="b" type="button">Open</button><div id="sheet" role="dialog" data-state="closed" hidden></div>
<script>b.onclick = () => { sheet.hidden = false; sheet.offsetHeight; sheet.dataset.state = "open"; };
addEventListener("keydown", (e) => { if (e.key === "Escape") sheet.dataset.state = "closed"; });</script>`;
  const keyframes = `#sheet[data-state="open"] { animation: up 400ms linear; } #sheet[data-state="closed"] { animation: down 400ms linear forwards; } @keyframes up { from { translate: 0 100%; } } @keyframes down { to { translate: 0 100%; } }`;
  const transition = `#sheet { translate: 0 100%; transition: translate 400ms linear; } #sheet[data-state="open"] { translate: 0 0; }`;
  assert.ok(ids(page(keyframes), ["--click", "#b"]).has("motion.restarts"));
  assert.ok(!ids(page(transition), ["--click", "#b"]).has("motion.restarts"));
});

test("motion.layout-property: an in-flow margin animation is reported, a height reveal is not", () => {
  const page = (prop, to) => `<style>#box { ${prop}: 0px; height: 20px; overflow: hidden; transition: ${prop} 200ms; } #box.on { ${prop}: ${to}; }</style><button id="b" type="button">Go</button><div id="box">Box</div><script>b.onclick = () => box.classList.toggle("on");</script>`;
  assert.ok(ids(page("margin-left", "80px"), ["--click", "#b"]).has("motion.layout-property"));
  assert.ok(!ids(page("padding-inline-end", "0px"), ["--click", "#b"]).has("motion.layout-property"));
  const reveal = `<style>#box { height: 0; overflow: hidden; transition: height 200ms; } #box.on { height: 80px; }</style><button id="b" type="button">Go</button><div id="box">Box</div><script>b.onclick = () => box.classList.toggle("on");</script>`;
  assert.ok(!ids(reveal, ["--click", "#b"]).has("motion.layout-property"));
});

test("--fail-on takes rule IDs: exit 2 only when one of them was found, 1 for an unknown one", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-failon-"));
  const html = join(dir, "page.html");
  writeFileSync(html, '<!doctype html><html lang="en"><meta charset="utf-8"><body><main><p style="height: 600px">Content</p></main></body></html>');
  const run = (value) => runMeasure(html, "--no-discover", "--no-tab", "--fail-on", value).status;
  writeFileSync(join(dir, "shift.html"), '<!doctype html><html lang="en"><meta charset="utf-8"><body><div id="s"></div><p style="height: 600px">Content</p><script>setTimeout(() => { s.style.height = "200px"; }, 300);</script></body></html>');
  const shift = (value) => runMeasure(join(dir, "shift.html"), "--no-discover", "--no-tab", "--fail-on", value).status;
  assert.equal(shift("layout.cls"), 2);
  assert.equal(shift("motion.restarts,layout.cls"), 2);
  assert.equal(run("layout.cls,motion.restarts"), 0);
  assert.equal(run("layout.nope"), 1);
});

test("backbone.css: a sheet closed mid-opening does not jump", () => {
  const head = `<link rel="stylesheet" href="${pathToFileURL(BACKBONE).href}"><style>#sheet { position: fixed; inset: auto 0 0; height: 400px; } #sheet[data-state="closed"] { pointer-events: none; }</style>`;
  const page = `<button id="b" type="button">Open</button><div id="sheet" role="dialog" class="surface-dialog sheet-up" hidden></div>
<script>b.onclick = () => { sheet.dataset.state = "open"; sheet.hidden = false; };
addEventListener("keydown", (e) => { if (e.key === "Escape") sheet.dataset.state = "closed"; });</script>`;
  const res = measureIds(page, { head, args: ["--click", "#b"] });
  assert.ok(!res.ids.has("motion.restarts"), res.stdout);
  assert.doesNotMatch(res.stdout, /not checked: interruption/);
});

test("backbone.css sheets stay hidden when the app hides them, and follow a drag with no lag", async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent('<style>.gone[data-state="closed"] { visibility: hidden; }</style><div class="sheet-up gone" data-state="closed">Closed</div><div id="d" class="sheet-up" data-state="open" data-dragging>Drag</div>');
    await page.addStyleTag({ path: BACKBONE });
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => {
      const [shut, drag] = [document.querySelector(".gone"), document.getElementById("d")];
      const top = drag.getBoundingClientRect().top;
      drag.style.translate = "0 100px";
      return { visibility: getComputedStyle(shut).visibility, moved: drag.getBoundingClientRect().top - top };
    });
    assert.deepEqual(seen, { visibility: "hidden", moved: 100 });
  } finally {
    await browser.close();
  }
});

test("motion.restarts passes a close computed from the app's own clock, and is checked under --dark", () => {
  const page = `<style>#sheet { position: fixed; inset: auto 0 0; height: 400px; }</style><button id="b" type="button">Open</button><div id="sheet" role="dialog" hidden></div>
<script>let start;
const run = (from, to) => sheet.animate({ translate: ["0 " + from + "px", "0 " + to + "px"] }, { duration: 400, fill: "forwards" });
b.onclick = () => { sheet.hidden = false; start = performance.now(); run(400, 0); };
addEventListener("keydown", (e) => { if (e.key !== "Escape") return; const done = Math.min(1, (document.timeline.currentTime - sheet.getAnimations()[0].startTime) / 400); sheet.getAnimations()[0].cancel(); run(400 * (1 - done), 400); });</script>`;
  assert.ok(!ids(page, ["--click", "#b"]).has("motion.restarts"));
  const restart = page.replace("run(400 * (1 - done), 400)", "run(0, 400)");
  assert.ok(ids(restart, ["--click", "#b", "--dark"]).has("motion.restarts"));
});

test("layout.late-shift leaves a slow reveal the click started alone, and --rtl reports no moved control", () => {
  const reveal = `<style>#box { height: 0; overflow: hidden; transition: height 900ms linear; } #box.on { height: 200px; }</style><button id="b" type="button">More</button><div id="box">Box</div><p>Rest of the page</p><script>b.onclick = () => box.classList.add("on");</script>`;
  assert.ok(!ids(reveal, ["--click", "#b"]).has("layout.late-shift"));
  assert.ok(!ids(`<main><button type="button">Save</button></main>`, ["--rtl", "--no-discover"]).has("layout.control-moved"));
});
