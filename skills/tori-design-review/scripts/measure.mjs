// Tori Review measurements: renders a page and runs every deterministic rendered check.
// usage: node measure.mjs <url or file> [--width 1440] [--height 900] [--touch] [--dark | --light] [--rtl]
//        [--scope <selector>] [--click <selector>]... [--hover <selector>]... [--no-tab]
//        [--contract <file>] [--fail-on none|hl|any] [--json out.json]
//        node measure.mjs --probe   (prints probe.js, registry thresholds bound in, for the Playwright MCP's browser_evaluate)
// Exit codes: 0 clean, 1 usage/runtime error, 2 findings matched --fail-on.
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchBrowser, parsePositiveInt } from "../../tori-design/scripts/browser.mjs";
import { findContract, parseContract, validateContract } from "../../tori-design/scripts/contract.mjs";
import { HYPE_RE } from "../../tori-design/scripts/lexicon.mjs";
import { idOf, printGroupedFindings, suppressDeviations, thresholds } from "./rules.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const probe = readFileSync(join(here, "probe.js"), "utf8");
const t = thresholds();
const args = process.argv.slice(2);
if (args.includes("--probe")) {
  process.stdout.write(`(opts) => (${probe})({ t: ${JSON.stringify(t)}, hypeSource: ${JSON.stringify(HYPE_RE.source)}, ...opts })`);
  process.exit(0);
}

const usage = "usage: node measure.mjs <url or file> [--width 1440] [--height 900] [--touch] [--dark | --light] [--rtl] [--scope <selector>] [--click <selector>]... [--hover <selector>]... [--no-tab] [--contract <file>] [--fail-on none|hl|any] [--json out.json]";
const opt = { width: 1440, height: 900, click: [], hover: [], failOn: "none" };
const positionals = [];
for (let i = 0; i < args.length; i++) {
  const m = /^--([a-z-]+)(?:=(.*))?$/.exec(args[i]);
  if (!m) { positionals.push(args[i]); continue; }
  const [, name, inline] = m;
  if (["touch", "dark", "light", "no-tab", "rtl"].includes(name)) { opt[name] = true; continue; }
  const value = inline ?? args[++i];
  if (value === undefined) { console.error(`--${name} needs a value\n${usage}`); process.exit(1); }
  if (name === "width" || name === "height") opt[name] = parsePositiveInt(name, value); else if (name === "click" || name === "hover") opt[name].push(value);
  else if (name === "scope") opt.scope = value;
  else if (name === "contract") opt.contract = value;
  else if (name === "fail-on") {
    if (!["none", "hl", "any"].includes(value)) { console.error(`--fail-on must be none, hl or any, got "${value}"`); process.exit(1); }
    opt.failOn = value;
  }
  // Only a .json path may be overwritten, so `--json page.html` can't clobber source.
  else if (name === "json") {
    if (!value.endsWith(".json")) { console.error(`--json needs an output path ending in .json, got "${value}"`); process.exit(1); }
    opt.json = value;
  }
  else { console.error(`unknown option --${name}\n${usage}`); process.exit(1); }
}
const url = positionals[0];
if (!url) { console.error(usage); process.exit(1); }
const isFile = statSync(url, { throwIfNoEntry: false })?.isFile();
const target = isFile ? pathToFileURL(resolve(url)).href : url;
const contractPath = opt.contract ?? (isFile ? findContract(resolve(url, "..")) : null) ?? findContract(".");
const contract = contractPath ? parseContract(contractPath) : null;

const run = (page, o) => page.evaluate(`(${probe})(${JSON.stringify({ touch: !!opt.touch, rtl: !!opt.rtl, scope: opt.scope, t, hypeSource: HYPE_RE.source, ...o })})`);
// Text over gradients, images and glass: screenshot the ground with the text made transparent, then sample it.
async function pixelContrast(page, queue) {
  const style = await page.addStyleTag({ content: "[data-tori-contrast-sample]{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}" });
  const png = await page.screenshot({ animations: "disabled" });
  await style.evaluate((el) => el.remove());
  await page.evaluate(() => { for (const el of document.querySelectorAll("[data-tori-contrast-sample]")) el.removeAttribute("data-tori-contrast-sample"); });
  return (await run(page, { mode: "pixel-contrast", png: `data:image/png;base64,${png.toString("base64")}`, queue })).findings;
}

const browser = await launchBrowser();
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
  if (opt.rtl) await page.evaluate(() => { if (!document.documentElement.dir) document.documentElement.dir = "rtl"; });

  Object.assign(report, await run(page, { mode: "audit" }));
  if (report.pixelContrastQueue.length) report.findings.push(...(await pixelContrast(page, report.pixelContrastQueue)));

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

if (contract) for (const p of validateContract(contract)) report.findings.push({ dim: 3, hl: null, check: "invalid", where: `${relative(process.cwd(), contract.path)} · ${p.field}`, detail: p.message });
for (const f of report.findings) f.id = idOf(f.check);
const suppressed = suppressDeviations(report.findings, contract);
if (opt.json) writeFileSync(opt.json, JSON.stringify(report, null, 2));

// ---------- print ----------
const { meta, stats, findings } = report;
console.log(`Tori measure · ${meta.url} · ${meta.viewport}${meta.touch ? " touch" : ""} · ${meta.elements} elements · root scale ${meta.rootScale}`);
if (contract) console.log(`contract: ${relative(process.cwd(), contract.path)}`);
for (const [id, [reason, n]] of suppressed) console.log(`suppressed by contract deviation: ${id} x${n} (${reason})`);
console.log(`text sizes: ${Object.entries(stats.textSizes).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}px x${v}`).join(", ")}`);
console.log(`fonts: ${Object.entries(stats.fonts).map(([k, v]) => `${k} x${v}`).join(", ")}`);
console.log(`icons: ${stats.lucide} Lucide, ${stats.otherIcons} other, ${stats.iconOnly} icon-only · sizes ${Object.entries(stats.iconSizes).map(([k, v]) => `${k}px x${v}`).join(", ") || "none"} · strokes ${Object.keys(stats.strokes).join(", ") || "n/a"}`);
if (stats.pixelContrastSkipped) console.log(`pixel contrast: ${stats.pixelContrastSkipped} text elements over gradients or glass past the first 50 were not sampled`);
console.log(`hues: ${stats.hues.map((h) => `${h.hue} ${h.share}%`).join(", ") || "none at accent chroma"}`);
if (report.keyboard) console.log(`keyboard: ${report.keyboard.stops} Tab stops, ${report.keyboard.noRing.length} without an indicator${report.keyboard.trap ? ", TRAP" : ""}`);
for (const it of report.interactions) console.log(`${it.kind} ${it.selector} (${it.step}): ${it.error ? "failed: " + it.error : `${it.animations} animations, ${it.stacked.length} stacked, ${it.missing.length} changed without motion`}`);

const hardLines = findings.filter((f) => f.hl).length;
console.log(`\n${findings.length} findings, ${hardLines} on hard lines. Evidence, not verdicts: judge each in context.`);
printGroupedFindings(findings, { maxPerCheck: 6, jsonOut: opt.json });
if ((opt.failOn === "hl" && hardLines > 0) || (opt.failOn === "any" && findings.length > 0)) process.exit(2);
