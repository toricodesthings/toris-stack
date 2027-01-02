// Tori Review measurements: renders a page and runs every deterministic rendered check.
// usage: node measure.mjs <url or file> [--width 1440] [--height 900] [--touch] [--dark | --light] [--rtl] [--matrix]
//        [--scope <selector>] [--click <selector>]... [--hover <selector>]... [--no-discover] [--max-triggers 20]
//        [--isolate] [--no-tab] [--compare-skeleton <loading url or file>]
//        [--contract <file>|none] [--storage-state <file>] [--slow] [--landing] [--fail-on none|hl|any|<rule-id>,...] [--json out.json] [--shot out.png]
// --landing says this URL is a landing page, dropping the rules it replaces (tori-design/rules.md, Landing pages).
// A contract's `landing` routes do the same with no flag, and refuse any other route.
// A URL names no app: with an app contract below the working directory, pass --contract <file>, or `none` for an app without one.
// --storage-state is a signed-in session saved by Playwright (context.storageState). Without it, a page behind a login is refused, never measured as the app.
// --slow loads cold on Slow 4G (4x CPU on touch views) and lifts both before interacting.
// Without --click, triggers are discovered from ARIA and HTML semantics (menus, dialogs, tabs, <details>), never arbitrary buttons.
// --matrix runs 1440x900 and 390x844 touch, each light and dark, in one browser. A finding an earlier view printed is only counted.
// --shot saves the page as loaded: one sheet per width, holding every scheme (out-1440.png, out-390.png).
//        node measure.mjs --probe   (prints probe.js, registry thresholds bound in, for the Playwright MCP's browser_evaluate)
// Exit codes: 0 clean, 1 usage/runtime error, 2 findings matched --fail-on.
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchBrowser, parsePositiveInt } from "../../tori-design/scripts/browser.mjs";
import { contractsUnder, findContract, parseContract, validateContract } from "../../tori-design/scripts/contract.mjs";
import { HYPE_RE } from "../../tori-design/scripts/lexicon.mjs";
import { LANDING, RULES, idOf, printGroupedFindings, printSuppressed, suppress, thresholds } from "./rules.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const probe = readFileSync(join(here, "probe.js"), "utf8");
const t = thresholds();
const args = process.argv.slice(2);
if (args.includes("--probe")) {
  process.stdout.write(`(opts) => (${probe})({ t: ${JSON.stringify(t)}, hypeSource: ${JSON.stringify(HYPE_RE.source)}, ...opts })`);
  process.exit(0);
}

const usage = "usage: node measure.mjs <url or file> [--width 1440] [--height 900] [--touch] [--dark | --light] [--rtl] [--matrix] [--scope <selector>] [--click <selector>]... [--hover <selector>]... [--no-discover] [--max-triggers 20] [--isolate] [--no-tab] [--compare-skeleton <url or file>] [--contract <file>|none] [--storage-state <file>] [--slow] [--landing] [--fail-on none|hl|any|<rule-id>,...] [--json out.json] [--shot out.png]";
const opt = { width: 1440, height: 900, click: [], hover: [], failOn: "none", maxTriggers: 20 };
const FLAGS = ["touch", "dark", "light", "no-tab", "rtl", "matrix", "no-discover", "isolate", "slow", "landing"];
const positionals = [];
const fail = (message) => { console.error(`${message}\n${usage}`); process.exit(1); };
for (let i = 0; i < args.length; i++) {
  const m = /^--([a-z-]+)(?:=(.*))?$/.exec(args[i]);
  if (!m) { positionals.push(args[i]); continue; }
  const [, name, inline] = m;
  if (FLAGS.includes(name)) { opt[name] = true; continue; }
  const value = inline ?? args[++i];
  if (value === undefined) fail(`--${name} needs a value`);
  if (name === "width" || name === "height") opt[name] = parsePositiveInt(name, value);
  else if (name === "max-triggers") opt.maxTriggers = parsePositiveInt(name, value);
  else if (name === "click" || name === "hover") opt[name].push(value);
  else if (name === "scope") opt.scope = value;
  else if (name === "contract") opt.contract = value;
  else if (name === "compare-skeleton") opt.skeleton = value;
  else if (name === "storage-state") {
    if (!statSync(value, { throwIfNoEntry: false })?.isFile()) fail(`--storage-state: no such file ${value}`);
    opt.storageState = value;
  }
  else if (name === "fail-on") {
    const unknown = value.split(",").filter((id) => !RULES.some((r) => r.id === id));
    if (!["none", "hl", "any"].includes(value) && unknown.length) fail(`--fail-on must be none, hl, any or rule IDs, got "${unknown.join(",")}"`);
    opt.failOn = value;
  }
  // Only a .json path may be overwritten, so `--json page.html` can't clobber source.
  else if (name === "json") {
    if (!value.endsWith(".json")) fail(`--json needs an output path ending in .json, got "${value}"`);
    opt.json = value;
  }
  else if (name === "shot") {
    if (!value.endsWith(".png")) fail(`--shot needs an output path ending in .png, got "${value}"`);
    opt.shot = value;
  }
  else fail(`unknown option --${name}`);
}
const url = positionals[0];
if (!url) fail("no url or file given");
const toUrl = (u) => (statSync(u, { throwIfNoEntry: false })?.isFile() ? pathToFileURL(resolve(u)).href : u);
const isFile = statSync(url, { throwIfNoEntry: false })?.isFile();
const target = toUrl(url);
const isolate = opt.isolate || target.startsWith("file:"); // a local file reloads fast; a live app reloads only when it navigated
const nearest = (isFile ? findContract(resolve(url, "..")) : null) ?? findContract(".");
const otherApps = opt.contract || isFile ? [] : contractsUnder(".").filter((path) => path !== nearest);
if (otherApps.length) {
  const choices = [nearest, ...otherApps].filter(Boolean).map((path) => `  --contract ${relative(process.cwd(), path)}`);
  fail(`${url} does not say which app it is. Add the one it belongs to:\n${choices.join("\n")}\n  --contract none   (an app with no contract)`);
}
const contractPath = opt.contract === "none" ? null : opt.contract ?? nearest;
const contract = contractPath ? parseContract(contractPath) : null;
const route = isFile ? null : new URL(target).pathname.replace(/(.)\/$/, "$1");
const listed = route !== null && !!contract?.landing?.routes.includes(route);
if (opt.landing && route !== null && contract?.landing && !listed) fail(`--landing: ${route} is not listed under \`landing\` in design-contract.md, so the app rules apply`);
const onLanding = opt.landing || listed;
const scheme = opt.dark ? "dark" : opt.light ? "light" : "no-preference";
const RUNS = opt.matrix
  ? [[1440, 900, false, "light"], [1440, 900, false, "dark"], [390, 844, true, "light"], [390, 844, true, "dark"]].map(([width, height, touch, s]) => ({ width, height, touch, scheme: s }))
  : [{ width: opt.width, height: opt.height, touch: !!opt.touch, scheme }];

// Web Vitals CLS: the largest session window (gaps < 1s, window < 5s), ignoring shifts right after input.
// Every shift is kept with what moved, so a finding can name it.
const CLS_OBSERVER = `window.__toriCls = 0; window.__toriShifts = []; let cur = 0, first = 0, last = 0;
new PerformanceObserver((list) => { for (const e of list.getEntries()) { if (e.hadRecentInput || (e.startTime >= window.__toriFlip && e.startTime < window.__toriFlip + 300)) continue;
  window.__toriShifts.push({ t: e.startTime, value: e.value, nodes: (e.sources || []).filter((s) => s.node).map((s) => ({ el: s.node, from: s.previousRect, to: s.currentRect })) });
  if (cur && e.startTime - last < 1000 && e.startTime - first < 5000) cur += e.value; else { cur = e.value; first = e.startTime; }
  last = e.startTime; window.__toriCls = Math.max(window.__toriCls, cur); } }).observe({ type: "layout-shift", buffered: true });`;

const runIn = (cfg) => (page, o) => page.evaluate(`(${probe})(${JSON.stringify({ touch: cfg.touch, rtl: !!opt.rtl, scope: opt.scope, t, hypeSource: HYPE_RE.source, ...o })})`);
// Text over gradients, images and glass: screenshot the ground with the text made transparent, then sample it.
async function pixelContrast(page, run, queue) {
  const style = await page.addStyleTag({ content: "[data-tori-contrast-sample]{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}" });
  const png = await page.screenshot({ animations: "disabled" });
  await style.evaluate((el) => el.remove());
  await page.evaluate(() => { for (const el of document.querySelectorAll("[data-tori-contrast-sample]")) el.removeAttribute("data-tori-contrast-sample"); });
  return (await run(page, { mode: "pixel-contrast", png: `data:image/png;base64,${png.toString("base64")}`, queue })).findings;
}

// DevTools' Slow 4G with the cache off. Returns the call that lifts it.
async function throttle(context, page, cfg) {
  const cdp = await context.newCDPSession(page);
  const net = (latency, downloadThroughput, uploadThroughput) => cdp.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput, uploadThroughput });
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await net(562.5, (1.6e6 / 8) * 0.9, (750e3 / 8) * 0.9);
  if (cfg.touch) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return async () => {
    await net(0, -1, -1);
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  };
}

// A login page answers for every address behind it, so its findings would read as the app's.
const LOGIN_PATH = /(?:^|[/_-])(?:login|log-in|signin|sign-in|auth|sso)(?:$|[/_-])/i;
const LOOPBACK = /\/\/(?:127\.0\.0\.1|\[::1\])(?=[:/]|$)/;
function refuseLogin(asked, landed) {
  const [from, to] = [asked, landed].map((href) => new URL(href.replace(LOOPBACK, "//localhost")));
  const isLogin = from.origin !== to.origin || (LOGIN_PATH.test(to.pathname) && !LOGIN_PATH.test(from.pathname));
  if (isLogin) throw new Error(`not checked: ${asked} sent the browser to ${to.origin}${to.pathname}. Pass a signed-in session with --storage-state <file>, or measure that address itself`);
}

async function load(page, href, cfg, { settle = 800, timeout = 30000 } = {}) {
  await page.goto(href, { waitUntil: "networkidle", timeout });
  await page.evaluate(() => document.fonts.ready);
  if (contract?.themeAttr && cfg.scheme !== "no-preference") await page.evaluate(([a, v]) => document.documentElement.setAttribute(a, v), [contract.themeAttr.attr, contract.themeAttr[cfg.scheme]]);
  await page.waitForTimeout(settle); // let the entrance settle so it isn't read as a loop
  if (!href.startsWith("file:")) refuseLogin(href, page.url()); // after the settle: many apps send you to the login from script
  if (!opt.rtl) return;
  // The flip itself moves everything; the observer skips the 300ms after it.
  await page.evaluate(() => { if (!document.documentElement.dir) { window.__toriFlip = performance.now(); document.documentElement.dir = "rtl"; } });
  await page.waitForTimeout(300);
}

// One recorded step (open, close or hover): stacked and missing motion, plus focus state for overlays.
async function step(page, run, report, kind, selector, name) {
  await run(page, { mode: "record-start" });
  try {
    if (name === "open") await page.click(selector, { timeout: 3000 });
    else if (name === "close") await page.keyboard.press("Escape");
    else await page.hover(selector, { timeout: 3000 });
  } catch (error) {
    report.interactions.push({ kind, selector, step: name, error: error.message.split("\n")[0] });
    await run(page, { mode: "record-stop" });
    return false;
  }
  await page.waitForTimeout(name === "open" ? 1200 : 700); // an open waits longer, to catch a late shift
  report.interactions.push({ kind, selector, step: name, ...(await run(page, { mode: "record-stop" })) });
  return true;
}

// Open again, hold the opening at 30%, press Escape: the close must start where the overlay is.
async function interrupt(page, run, report, selector) {
  await run(page, { mode: "interrupt-arm" });
  try {
    await page.click(selector, { timeout: 3000 });
    // Press Escape about 30% into whatever started moving.
    const ms = await page.waitForFunction(() => window.__toriArm?.duration, null, { timeout: 400 }).then((h) => h.jsonValue(), () => 0);
    await page.waitForTimeout(ms * 0.3);
    await page.keyboard.press("Escape");
  } catch {}
  const res = await run(page, { mode: "interrupt-check" });
  if (res.checked) report.findings.push(...res.findings);
  else report.uninterrupted.push(selector);
  await page.waitForTimeout(500);
}

// Feedback belongs to the press, not the release: hold each control, compare, then let go off it so nothing fires.
async function pressFeedback(page, run, report) {
  const { presses, pressMs: ms } = await run(page, { mode: "discover" });
  for (const selector of presses) {
    const box = await page.locator(selector).first().boundingBox();
    if (!box || box.y < 0 || box.y + box.height > page.viewportSize().height) continue;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(500); // let the hover settle so it isn't read as the press
    const rest = await run(page, { mode: "press-state", selector });
    await page.mouse.down();
    await page.waitForTimeout(ms);
    const held = await run(page, { mode: "press-state", selector });
    await page.mouse.move(0, 0);
    await page.mouse.up();
    if (held.look === rest.look) report.findings.push({ dim: 15, hl: null, check: "no-press-feedback", where: selector, detail: `looks the same ${ms}ms after pointer-down` });
  }
}

async function interactions(page, run, report, cfg) {
  let clicks = opt.click.map((selector) => ({ selector, kind: "overlay" }));
  let hovers = opt.hover;
  if (!clicks.length && !opt["no-discover"]) {
    const found = await run(page, { mode: "discover" });
    clicks = found.triggers.slice(0, opt.maxTriggers);
    if (!hovers.length && !cfg.touch) hovers = found.hovers;
    report.triggers = { discovered: found.triggers.length, tested: 0, skipped: Math.max(0, found.triggers.length - opt.maxTriggers) };
  }
  for (const { selector, kind } of clicks) {
    if (!(await step(page, run, report, "click", selector, "open"))) continue;
    if (report.triggers) report.triggers.tested++;
    const opened = await run(page, { mode: "focus-state", selector });
    if (opened.closes > 1) report.findings.push({ dim: 3, hl: null, check: "double-close", where: selector, detail: `${opened.closes} close controls (✕, Close, Cancel) in one dialog` });
    await step(page, run, report, "click", selector, "close");
    const closed = await run(page, { mode: "focus-state", selector });
    const interruptible = kind === "overlay" && opened.overlay && !(opt.matrix && cfg.scheme === "dark"); // one theme is enough in a matrix
    // Tabs and <details> keep focus where it is; only an overlay that took focus must hand it back.
    if (kind === "overlay" && opened.overlayFocused && !closed.onTrigger) report.findings.push({ dim: 16, hl: 11, check: "focus-not-restored", where: selector, detail: `after Escape, focus is on ${closed.active}, not the trigger` });
    if (isolate || page.url() !== target) await load(page, target, cfg);
    if (interruptible) {
      await interrupt(page, run, report, selector);
      if (isolate || page.url() !== target) await load(page, target, cfg);
    }
  }
  for (const selector of hovers) {
    const rest = await run(page, { mode: "fill-state", selector });
    if (!(await step(page, run, report, "hover", selector, "hover"))) continue;
    report.findings.push(...(await run(page, { mode: "fill-state", selector, rest })).findings);
  }
  for (const it of report.interactions) {
    const during = `(${it.kind} ${it.selector} ${it.step})`;
    for (const l of it.layout || []) report.findings.push({ dim: 15, hl: null, check: "layout-property", where: l.where, detail: `animates ${l.props} on an element in the page flow ${during}` });
    if (it.kind === "click") for (const l of it.late || []) report.findings.push({ dim: 16, hl: null, check: "late-shift", where: l.where, detail: `${l.detail} after the response was over ${during}` });
    for (const s of it.stacked || []) report.findings.push({ dim: 15, hl: 7, check: "stacked-motion", where: s.inner, detail: `animates (${s.props}) inside ${s.outer}, which is already animating (${it.kind} ${it.selector} ${it.step})` });
    for (const w of it.missing || []) report.findings.push({ dim: 15, hl: 7, check: "change-without-motion", where: w, detail: `appeared or changed state with no animation (${it.kind} ${it.selector} ${it.step})` });
  }
}

// Keyboard path: every Tab stop needs a visible indicator; order should follow the eye.
async function keyboard(page, run, report) {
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
  for (const s of stops.filter((x) => x.weakRing)) report.findings.push({ dim: 16, hl: 11, check: "weak-focus-ring", where: s.where, detail: s.weakRing });
  for (const s of stops.filter((x) => x.obscuredBy)) report.findings.push({ dim: 16, hl: 11, check: "focus-obscured", where: s.where, detail: `focused but entirely covered by ${s.obscuredBy}` });
  if (report.keyboard.trap) report.findings.push({ dim: 16, hl: 11, check: "keyboard-trap", where: stops.at(-1).where, detail: "Tab stopped moving" });
  for (const w of backwards) report.findings.push({ dim: 5, hl: null, check: "focus-jumps-back", where: w, detail: "Tab order jumps up the page: DOM order differs from visual order" });
}

async function measure(browser, cfg) {
  const run = runIn(cfg);
  const report = { interactions: [], uninterrupted: [], keyboard: null, triggers: null, run: cfg };
  const context = await browser.newContext({ viewport: { width: cfg.width, height: cfg.height }, colorScheme: cfg.scheme, hasTouch: cfg.touch, isMobile: cfg.touch, storageState: opt.storageState });
  await context.addInitScript(CLS_OBSERVER);
  const page = await context.newPage();
  const lift = opt.slow ? await throttle(context, page, cfg) : null;
  await load(page, target, cfg, lift ? { settle: 3000, timeout: 120000 } : {});
  if (opt.shot) shots.push({ width: cfg.width, png: (await page.screenshot()).toString("base64") });
  Object.assign(report, await run(page, { mode: "audit" }));
  if (report.pixelContrastQueue.length) report.findings.push(...(await pixelContrast(page, run, report.pixelContrastQueue)));
  const cls = await run(page, { mode: "cls" });
  report.cls = cls.cls;
  report.findings.push(...cls.findings);
  if (lift) await lift();
  if (opt.skeleton) {
    const { boxes } = await run(page, { mode: "boxes" });
    const skel = await context.newPage();
    await load(skel, toUrl(opt.skeleton), cfg);
    report.findings.push(...(await run(skel, { mode: "boxes", against: boxes })).findings);
    await skel.close();
  }
  if (!opt["no-discover"]) await pressFeedback(page, run, report);
  await interactions(page, run, report, cfg);
  if (!opt["no-tab"] && !cfg.touch) await keyboard(page, run, report);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(300);
  report.findings.push(...(await run(page, { mode: "reduced" })).findings);
  await context.close();
  if (contract) for (const p of validateContract(contract)) report.findings.push({ dim: 3, hl: null, check: "invalid", where: `${relative(process.cwd(), contract.path)} · ${p.field}`, detail: p.message });
  for (const f of report.findings) f.id = idOf(f.check);
  report.suppressed = [...suppress(report.findings, contract?.deviations)];
  report.landing = [...suppress(report.findings, onLanding && LANDING)];
  return report;
}

// One sheet per width: wide views stack, phone views sit side by side.
async function saveSheets(browser) {
  for (const width of new Set(shots.map((s) => s.width))) {
    const page = await browser.newPage({ viewport: { width: 100, height: 100 } });
    const views = shots.filter((s) => s.width === width).map((s) => `<img width="${width}" src="data:image/png;base64,${s.png}">`);
    await page.setContent(`<body style="margin:0"><main style="display:inline-flex;gap:16px;flex-direction:${width > 800 ? "column" : "row"}">${views.join("")}</main>`);
    const path = opt.shot.replace(/\.png$/, `-${width}.png`);
    await page.locator("main").screenshot({ path });
    await page.close();
    console.log(`shot: ${path}`);
  }
}

const printed = new Set();
function print(report) {
  const { meta, stats, findings, run } = report;
  console.log(`Tori measure · ${meta.url} · ${meta.viewport}${meta.touch ? " touch" : ""}${run.scheme !== "no-preference" ? ` ${run.scheme}` : ""} · ${meta.elements} elements · root scale ${meta.rootScale}`);
  if (contract) console.log(`contract: ${relative(process.cwd(), contract.path)}`);
  printSuppressed(report.suppressed, report.landing);
  console.log(`text sizes: ${Object.entries(stats.textSizes).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}px x${v}`).join(", ")}`);
  console.log(`fonts: ${Object.entries(stats.fonts).map(([k, v]) => `${k} x${v}`).join(", ")}`);
  console.log(`alignment lines: ${stats.alignmentLines.length} start edges at ${stats.alignmentLines.slice(0, 16).join(", ")}px${stats.alignmentLines.length > 16 ? ", ..." : ""}`);
  console.log(`icons: ${stats.lucide} Lucide, ${stats.otherIcons} other, ${stats.iconOnly} icon-only · sizes ${Object.entries(stats.iconSizes).map(([k, v]) => `${k}px x${v}`).join(", ") || "none"} · strokes ${Object.keys(stats.strokes).join(", ") || "n/a"}`);
  if (stats.pixelContrastSkipped) console.log(`pixel contrast: ${stats.pixelContrastSkipped} text elements over gradients or glass past the first 50 were not sampled`);
  console.log(`hues: ${stats.hues.map((h) => `${h.hue} ${h.share}%`).join(", ") || "none at accent chroma"}`);
  console.log(`layout shift: ${report.cls.toFixed(3)}`);
  if (report.triggers) console.log(`triggers: ${report.triggers.discovered} discovered, ${report.triggers.tested} tested, ${report.triggers.skipped} skipped`);
  if (report.keyboard) console.log(`keyboard: ${report.keyboard.stops} Tab stops, ${report.keyboard.noRing.length} without an indicator${report.keyboard.trap ? ", TRAP" : ""}`);
  for (const it of report.interactions) console.log(`${it.kind} ${it.selector} (${it.step}): ${it.error ? "failed: " + it.error : `${it.animations} animations, ${it.stacked.length} stacked, ${it.missing.length} changed without motion`}`);
  for (const selector of report.uninterrupted) console.log(`not checked: interruption ${selector} (nothing CSS or WAAPI to pause)`);
  const hardLines = findings.filter((f) => f.hl).length;
  console.log(`\n${findings.length} findings, ${hardLines} on hard lines. Evidence, not verdicts: judge each in context.`);
  const keyOf = (f) => `${f.id} ${f.where} ${f.detail.replace(/ at [\d.]+s/g, "")}`; // load timing differs per view
  const fresh = findings.filter((f) => !printed.has(keyOf(f)));
  if (fresh.length < findings.length) console.log(`${findings.length - fresh.length} already printed for an earlier view; ${fresh.length} new here:`);
  for (const f of fresh) printed.add(keyOf(f));
  printGroupedFindings(fresh, { maxPerCheck: 6, jsonOut: opt.json });
  if (opt.failOn === "hl") return hardLines > 0;
  if (opt.failOn === "any") return findings.length > 0;
  const ids = opt.failOn.split(",");
  return findings.some((f) => ids.includes(f.id));
}

const browser = await launchBrowser();
const reports = [];
const shots = [];
try {
  for (const cfg of RUNS) reports.push(await measure(browser, cfg));
  if (opt.shot) await saveSheets(browser);
} catch (error) {
  if (!error.message.startsWith("not checked:")) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
if (process.exitCode) process.exit();
if (opt.json) writeFileSync(opt.json, JSON.stringify(opt.matrix ? { runs: reports } : reports[0], null, 2));
const failed = reports.map((r, i) => { if (i) console.log("\n---\n"); return print(r); });
if (opt.matrix) console.log(`\nmatrix: ${reports.map((r) => `${r.meta.viewport}${r.run.touch ? " touch" : ""} ${r.run.scheme} ${r.findings.length} findings`).join(" · ")}`);
console.log(`measure: ${reports.reduce((n, r) => n + r.findings.length, 0)} total, ${reports.reduce((n, r) => n + r.findings.filter((f) => f.hl).length, 0)} HL, exit ${failed.some(Boolean) ? 2 : 0}`); // last, so a pipe through tail keeps it
if (failed.some(Boolean)) process.exit(2);
