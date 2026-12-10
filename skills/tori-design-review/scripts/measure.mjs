// Tori Review measurements: renders a page and runs every deterministic rendered check.
// usage: node measure.mjs <url or file> [--width 1440] [--height 900] [--touch] [--dark | --light]
//        [--scope <selector>] [--click <selector>]... [--hover <selector>]... [--no-tab] [--json out.json]
//        node measure.mjs --probe   (prints probe.js, registry thresholds bound in, for the Playwright MCP's browser_evaluate)
import { createRequire } from "node:module";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { idOf, thresholds } from "./rules.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const probe = readFileSync(join(here, "probe.js"), "utf8");
const t = thresholds();
const args = process.argv.slice(2);
if (args.includes("--probe")) {
  process.stdout.write(`(opts) => (${probe})({ t: ${JSON.stringify(t)}, ...opts })`);
  process.exit(0);
}

const usage = "usage: node measure.mjs <url or file> [--width 1440] [--height 900] [--touch] [--dark | --light] [--scope <selector>] [--click <selector>]... [--hover <selector>]... [--no-tab] [--json out.json]";
const opt = { width: 1440, height: 900, click: [], hover: [] };
const positionals = [];
for (let i = 0; i < args.length; i++) {
  const m = /^--([a-z-]+)(?:=(.*))?$/.exec(args[i]);
  if (!m) { positionals.push(args[i]); continue; }
  const [, name, inline] = m;
  if (["touch", "dark", "light", "no-tab"].includes(name)) { opt[name] = true; continue; }
  const value = inline ?? args[++i];
  if (value === undefined) { console.error(`--${name} needs a value\n${usage}`); process.exit(1); }
  if (name === "width" || name === "height") {
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) { console.error(`--${name} must be a whole number above 0, got "${value}"`); process.exit(1); }
    opt[name] = n;
  } else if (name === "click" || name === "hover") opt[name].push(value);
  else if (name === "scope") opt.scope = value;
  // Only a .json path may be overwritten, so `--json page.html` can't clobber source.
  else if (name === "json") {
    if (!value.endsWith(".json")) { console.error(`--json needs an output path ending in .json, got "${value}"`); process.exit(1); }
    opt.json = value;
  }
  else { console.error(`unknown option --${name}\n${usage}`); process.exit(1); }
}
const url = positionals[0];
if (!url) { console.error(usage); process.exit(1); }
const target = statSync(url, { throwIfNoEntry: false })?.isFile() ? pathToFileURL(resolve(url)).href : url;

async function browserKit() {
  for (const name of ["playwright", "playwright-core"]) {
    try { return await import(name); } catch {}
    try { return createRequire(join(process.cwd(), "package.json"))(name); } catch {}
  }
  console.error("Playwright is not installed. In your project, run `pnpm add -D playwright` followed by `pnpm exec playwright install chromium`.");
  process.exit(1);
}

const run = (page, o) => page.evaluate(`(${probe})(${JSON.stringify({ touch: !!opt.touch, scope: opt.scope, t, ...o })})`);
const chrome = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
const { chromium } = await browserKit();
const browser = await chromium.launch(chrome ? { executablePath: chrome } : {});
const report = { interactions: [], keyboard: null, reduced: [] };
try {
  const context = await browser.newContext({
    viewport: { width: opt.width, height: opt.height },
    colorScheme: opt.dark ? "dark" : opt.light ? "light" : "no-preference",
    hasTouch: !!opt.touch,
    isMobile: !!opt.touch,
  });
  const page = await context.newPage();
  await page.goto(target, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800); // let the entrance settle so it isn't read as a loop

  Object.assign(report, await run(page, { mode: "audit" }));

  // Wrap each interaction (and its Escape close) in a recording: stacked and missing motion.
  for (const [kind, list] of [["click", opt.click], ["hover", opt.hover]]) {
    for (const selector of list) {
      for (const step of kind === "click" ? ["open", "close"] : ["hover"]) {
        await run(page, { mode: "record-start" });
        try {
          if (step === "open") await page.click(selector, { timeout: 3000 });
          else if (step === "close") await page.keyboard.press("Escape");
          else await page.hover(selector, { timeout: 3000 });
        } catch (error) {
          report.interactions.push({ kind, selector, step, error: error.message.split("\n")[0] });
          await run(page, { mode: "record-stop" });
          continue;
        }
        await page.waitForTimeout(700);
        report.interactions.push({ kind, selector, step, ...(await run(page, { mode: "record-stop" })) });
      }
    }
  }

  // Keyboard path: every Tab stop needs a visible indicator; order should follow the eye.
  if (!opt["no-tab"] && !opt.touch) {
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await run(page, { mode: "focus-baseline" });
    const stops = [];
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      const stop = await run(page, { mode: "focus-check" });
      if (stops.length && stop.where === stops[0].where) break;
      if (stops.length > 2 && stop.where === stops.at(-1).where) { stops.push({ ...stop, trap: true }); break; }
      stops.push(stop);
    }
    const noRing = stops.filter((s) => s.where !== "body" && !s.indicator).map((s) => s.where);
    const backwards = stops.filter((s, i) => i && s.y < stops[i - 1].y - 40).map((s) => s.where);
    report.keyboard = { stops: stops.length, noRing, backwards, trap: stops.some((s) => s.trap) };
    for (const w of noRing) report.findings.push({ dim: 16, hl: 11, check: "no-focus-indicator", where: w, detail: "Tab focus shows no visible change" });
    if (report.keyboard.trap) report.findings.push({ dim: 16, hl: 11, check: "keyboard-trap", where: stops.at(-1).where, detail: "Tab stopped moving" });
    for (const w of backwards) report.findings.push({ dim: 5, hl: null, check: "focus-jumps-back", where: w, detail: "Tab order jumps up the page: DOM order differs from visual order" });
  }

  for (const it of report.interactions) {
    for (const s of it.stacked || []) report.findings.push({ dim: 15, hl: 7, check: "stacked-motion", where: s.inner, detail: `animates (${s.props}) inside ${s.outer}, which is already animating (${it.kind} ${it.selector} ${it.step})` });
    for (const w of it.missing || []) report.findings.push({ dim: 15, hl: 7, check: "change-without-motion", where: w, detail: `appeared or changed state with no animation (${it.kind} ${it.selector} ${it.step})` });
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(300);
  const reduced = await run(page, { mode: "reduced" });
  report.findings.push(...reduced.findings);
} finally {
  await browser.close();
}

for (const f of report.findings) f.id = idOf(f.check);
if (opt.json) writeFileSync(opt.json, JSON.stringify(report, null, 2));

// ---------- print ----------
const DIMS = { 1: "Wonder & story", 2: "Never sterile", 3: "Harmony", 4: "Color & accent", 5: "Scan path", 6: "Layout & disclosure", 7: "Element economy & copy", 8: "Effort", 9: "Spacing & symmetry", 10: "Geometry", 11: "Size & legibility", 12: "Icons", 13: "Typography", 14: "Surfaces & light", 15: "Motion", 16: "States, shell & access" };
const { meta, stats, findings } = report;
console.log(`Tori measure · ${meta.url} · ${meta.viewport}${meta.touch ? " touch" : ""} · ${meta.elements} elements · root scale ${meta.rootScale}`);
console.log(`text sizes: ${Object.entries(stats.textSizes).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}px x${v}`).join(", ")}`);
console.log(`fonts: ${Object.entries(stats.fonts).map(([k, v]) => `${k} x${v}`).join(", ")}`);
console.log(`icons: ${stats.lucide} Lucide, ${stats.otherIcons} other, ${stats.iconOnly} icon-only · sizes ${Object.entries(stats.iconSizes).map(([k, v]) => `${k}px x${v}`).join(", ") || "none"} · strokes ${Object.keys(stats.strokes).join(", ") || "n/a"}`);
console.log(`hues: ${stats.hues.map((h) => `${h.hue} ${h.share}%`).join(", ") || "none at accent chroma"}`);
if (report.keyboard) console.log(`keyboard: ${report.keyboard.stops} Tab stops, ${report.keyboard.noRing.length} without an indicator${report.keyboard.trap ? ", TRAP" : ""}`);
for (const it of report.interactions) console.log(`${it.kind} ${it.selector} (${it.step}): ${it.error ? "failed: " + it.error : `${it.animations} animations, ${it.stacked.length} stacked, ${it.missing.length} changed without motion`}`);

const byDim = new Map();
for (const f of findings) byDim.set(f.dim, [...(byDim.get(f.dim) || []), f]);
const hardLines = findings.filter((f) => f.hl).length;
console.log(`\n${findings.length} findings, ${hardLines} on hard lines. Evidence, not verdicts: judge each in context.`);
for (const dim of [...byDim.keys()].sort((a, b) => a - b)) {
  console.log(`\n${dim} · ${DIMS[dim]}`);
  const byCheck = new Map();
  for (const f of byDim.get(dim)) byCheck.set(f.id, [...(byCheck.get(f.id) || []), f]);
  for (const [check, list] of byCheck) {
    console.log(`  ${list[0].hl ? `[HL ${list[0].hl}] ` : ""}${check} x${list.length}`);
    for (const f of list.slice(0, 6)) console.log(`    ${f.where ? f.where + " · " : ""}${f.detail}`);
    if (list.length > 6) console.log(`    ... ${list.length - 6} more${opt.json ? ` in ${opt.json}` : " (use --json for all)"}`);
  }
}
