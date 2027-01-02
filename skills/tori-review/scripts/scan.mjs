// Tori Review source scan: every Tori rule that can be read straight from code.
// usage: node scan.mjs [dir or file ...] [--rtl] [--contract file] [--since ref] [--landing <file or folder>]... [--fail-on none|hl|any] [--json out.json]
// --landing names a landing page's own files. The rules it replaces (tori-design/rules.md, Landing pages) drop there and nowhere else.
// A contract's `landing` list does the same with no flag, and refuses any other path.
// Each file is judged by the nearest contract above it, so one run from a monorepo root covers every app by its own rules.
// Exit codes: 0 clean, 1 usage error, 2 findings matched --fail-on.
// Evidence, not verdicts: global token files may legitimately hold raw colours, and so on.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { contractsUnder, findContract, parseContract, validateContract } from "../../tori-design/scripts/contract.mjs";
import { CLAIM_RE, GENERIC_VERBS, HYPE_RE } from "../../tori-design/scripts/lexicon.mjs";
import { LANDING, T, idOf, printGroupedFindings, printSuppressed, suppress } from "./rules.mjs";

const args = process.argv.slice(2);
const valueOf = (flag) => { const at = args.indexOf(flag); return at >= 0 ? args[at + 1] ?? "" : null; };
const jsonOut = valueOf("--json");
const contractArg = valueOf("--contract");
const since = valueOf("--since");
const failOn = valueOf("--fail-on") ?? "none";
// Only a .json path may be overwritten, so `--json src/App.svelte` can't clobber source.
if (jsonOut !== null && !jsonOut.endsWith(".json")) { console.error(`--json needs an output path ending in .json, got "${jsonOut}"`); process.exit(1); }
if (since === "") { console.error("--since needs a git ref"); process.exit(1); }
if (!["none", "hl", "any"].includes(failOn)) { console.error(`--fail-on must be none, hl or any, got "${failOn}"`); process.exit(1); }
const landingAt = args.flatMap((a, i) => (a === "--landing" ? [i + 1] : []));
const flagValues = new Set([...landingAt, ...["--json", "--contract", "--since", "--fail-on"].flatMap((f) => (args.includes(f) ? [args.indexOf(f) + 1] : []))]);
const roots = args.filter((a, i) => !a.startsWith("--") && !flagValues.has(i));
const refuseRun = (why) => { console.error(`${why}\nusage: node scan.mjs [dir or file ...] [--rtl] [--contract file] [--since ref] [--landing <file or folder>]... [--fail-on none|hl|any] [--json out.json]`); process.exit(1); };
const unknown = args.find((a) => a.startsWith("--") && !["--rtl", "--contract", "--since", "--landing", "--fail-on", "--json"].includes(a));
if (unknown) refuseRun(`unknown option ${unknown}`);
const absent = roots.find((r) => !existsSync(r));
if (absent !== undefined) refuseRun(`${absent} not found`);
if (!roots.length) roots.push(".");
const inside = (path, dirs) => dirs.some((d) => path === d || path.startsWith(d + sep));
const parsed = new Map();
const byFolder = new Map();
// The contract that governs a file or folder: --contract, else the nearest one above it, else the working directory's.
function contractOf(target) {
  const path = resolve(target);
  const folder = statSync(path, { throwIfNoEntry: false })?.isDirectory() ? path : dirname(path);
  if (!byFolder.has(folder)) byFolder.set(folder, contractArg ?? findContract(folder) ?? findContract("."));
  const found = byFolder.get(folder);
  if (found && !parsed.has(found)) parsed.set(found, parseContract(found));
  return found ? parsed.get(found) : null;
}
const landingFlags = landingAt.map((i) => {
  const path = args[i] && !args[i].startsWith("--") ? resolve(args[i]) : null;
  const refuse = (why) => { console.error(`--landing ${args[i] ?? ""}: ${why}`); process.exit(1); };
  if (!path || !existsSync(path)) refuse("needs the landing page's own file or folder");
  const holdsApps = statSync(path).isDirectory() && contractsUnder(path).some((c) => dirname(c) !== path);
  if (holdsApps || existsSync(join(path, "package.json"))) refuse("names a whole app; name only the landing page's files");
  const listed = contractOf(path)?.landing;
  if (listed && !inside(path, listed.paths)) refuse("not listed under `landing` in design-contract.md, so the app rules apply");
  return path;
});
const rtlOn = (text, file) => args.includes("--rtl") || !!contractOf(file)?.rtl || /\bdir=["']rtl["']/.test(text);
const ICONISH = /\b(icon|svg|chevron|arrow|caret|lucide)/i; // directional icons are the one thing that mirrors
const TOKEN_DECL = /(?:^|[{;\s])(--[\w-]+)\s*:/g;
const RUNTIME_VAR = /^--(radix-|vt\b|app\b|tw-)/; // set by libraries or at runtime, never declared by the app

const UI = new Set([".tsx", ".jsx", ".ts", ".js", ".mjs", ".svelte", ".vue", ".astro", ".html"]);
const STYLE = new Set([".css", ".scss", ".pcss"]);
const SKIP = /(^|\/)(node_modules|dist|build|\.git|\.next|\.svelte-kit|\.output|coverage|out|target|gen|vendor)(\/|$)|\.min\.|\.d\.ts$|\.(test|spec)\.|routeTree\.gen/;

const files = [];
const walk = (p, files) => {
  if (SKIP.test(p)) return;
  const st = statSync(p, { throwIfNoEntry: false });
  if (!st) return;
  if (st.isDirectory()) for (const name of readdirSync(p)) walk(join(p, name), files);
  else if (UI.has(extname(p)) || STYLE.has(extname(p))) files.push(p);
};
roots.forEach((r) => walk(r, files));

// The rest of the app around a narrow scan: read for what it declares, never reported on.
function appAround(root) {
  for (let dir = resolve(root); ; dir = resolve(dir, "..")) {
    if (existsSync(join(dir, "package.json"))) {
      const around = [];
      for (const name of readdirSync(dir)) walk(join(dir, name), around);
      return around;
    }
    if (existsSync(join(dir, ".git")) || resolve(dir, "..") === dir) return [];
  }
}

// [dim, hard line, check, where it applies ("ui" | "style" | "all"), regex, optional filter(match, line, text)]
const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const GRID = T("space.off-grid-px", "grid"), MICRO = T("space.off-grid-px", "micro");
const offGrid = (n) => n > MICRO && Math.abs(n - Math.round(n / GRID) * GRID) > 0.01;
const PRIMITIVES = /(^|\/)primitives\//; // the one folder allowed to touch the headless base and raw controls
// The CSS rule block holding line i (from its "{" to its "}").
const blockAround = (lines, i) => {
  let a = i, b = i;
  while (a > 0 && !lines[a].includes("{")) a--;
  while (b < lines.length - 1 && !lines[b].includes("}")) b++;
  return lines.slice(a, b + 1).join("\n");
};
const RULES = [
  // 3 Harmony: build once, inherit everywhere
  [3, null, "headless-outside-primitives", "ui", /from\s+["']@radix-ui\/react-(?!icons)/, (m, line, text, file) => !PRIMITIVES.test(file.split("\\").join("/"))],
  [3, null, "raw-control", "ui", /<(button|input|select|textarea|dialog)\b/, (m, line, text, file) => !PRIMITIVES.test(file.split("\\").join("/")) && /\.(tsx|jsx|svelte|vue|astro)$/.test(file)],
  // 16 Semantic DOM. shortcut: single-line tags only, a tag split across lines is skipped; upgrade with a real parser.
  [16, null, "click-on-div", "ui", /<(?:div|span)(?=[\s>])(?:=>|[^>])*?(?:\bonClick|\bon:click|@click)\b(?:=>|[^>])*>/, (m) => !/\brole=/.test(m[0])],
  [16, null, "anchor-no-href", "ui", /<a(?=[\s>])(?!(?:=>|[^>])*(?:\bhref\b|\{\.\.\.))(?:=>|[^>])*>/],
  [16, null, "button-no-type", "ui", /<button(?=[\s>])(?!(?:=>|[^>])*(?:\btype\b|\{\.\.\.))(?:=>|[^>])*>/, (m, line, text, file) => PRIMITIVES.test(file.split("\\").join("/"))],
  // A scan can't see CSS, so a class, a style or a <style> block is taken to size the image.
  [16, null, "img-no-size", "ui", /<img(?=[\s/>])(?:=>|[^>])*>/, (m, line, text) => !/<style[\s>]/.test(text) && !/\{\.\.\.|\b(class|className|style)\s*[=:]/.test(m[0]) && !(/\bwidth\b/.test(m[0]) && /\bheight\b/.test(m[0]))],
  [15, null, "drag-variable", "ui", /setProperty\(\s*["'`]--(?:drag|swipe|offset)(?:-[xy])?["'`]/],
  // 16 RTL
  [16, null, "physical-css", "all", /\b(margin|padding)-(left|right)\s*:|(?<![\w-])(left|right)\s*:\s*[^;{]|text-align\s*:\s*(left|right)\b|(?<![\w-])(ml|mr|pl|pr|left|right|rounded-l|rounded-r)-[\w[]|\btext-(left|right)\b/, (m, line, text, file) => rtlOn(text, file)],
  [16, null, "scale-x-mirror", "all", /scaleX\(\s*-1\s*\)|scale\(\s*-1\b|(?<![\w-])-scale-x-100\b/, (m, line) => !ICONISH.test(line)],
  [16, null, "dir-auto-table", "ui", /<(td|th|tr)\b[^>]*\bdir=["']auto["']/],
  // 16 Shell: a bottom-fixed bar clears the home indicator
  [16, null, "missing-safe-area", "style", /position\s*:\s*fixed/, (m, line, text, file, i, lines) => { const block = blockAround(lines, i); return /(^|[\s;{])bottom\s*:\s*0(px)?\s*[;}]/.test(block) && !/safe-area-inset-bottom/.test(block); }],
  [16, null, "missing-safe-area", "ui", /\bfixed\b(?=[^"'`]*\bbottom-0\b)|\bbottom-0\b(?=[^"'`]*\bfixed\b)/, (m, line) => !/safe-area|safe-bottom|pb-safe/.test(line)],
  // 16 Shell: svh heights; dvh only on a fixed overlay; a vh line followed by its svh override is a fallback
  [16, null, "unstable-vh", "all", /(?<![\w.-])\d+(?:\.\d+)?([dl]?)vh\b/, (m, line, text, file, i, lines) => { const block = blockAround(lines, i); return m[1] === "d" ? !/\bfixed\b/.test(block) : !/\dsvh\b/.test(block); }],
  [16, null, "unstable-vh", "ui", /\b(?:min-|max-)?h-(screen|dvh|lvh)\b/, (m, line) => !(m[1] === "dvh" && /\bfixed\b/.test(line))],
  [16, 11, "zoom-disabled", "ui", /<meta\b(?=[^>]*\bviewport\b)[^>]*(?:user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1(?:\.0+)?(?![\d.]))|\bmaximumScale\s*:\s*1(?:\.0+)?(?![\d.])|\buserScalable\s*:\s*(?:false|["']no)/i],
  // 15 Motion
  [15, null, "raw-spring", "ui", /\bstiffness\s*[:=]\s*\{?\d|\bbounce\s*:\s*(\d*\.?\d+)|\btype\s*:\s*["']spring["'](?=[^}]*\bduration\s*:)(?=[^}]*\bvelocity\b)/, (m) => m[1] === undefined || +m[1] > T("motion.raw-spring", "bounce")],
  [15, null, "swipe-event", "ui", /["']swipe(?:left|right|up|down)["']|\bonSwiped?(?:Left|Right|Up|Down)\b/],
  [15, null, "transition-all", "all", /\btransition-all\b|transition(-property)?\s*:\s*all\b/],
  [15, null, "ease-in-entry", "all", /\bease-in\b(?!-out)/, (m, line) => !/pop-out|exit|leave|close/i.test(line)], // --pop-out exits are the one allowed ease-in
  [15, null, "attention-loop", "all", /\banimate-(pulse|ping|bounce)\b/],
  [15, null, "hover-scale-jump", "all", /\bhover:(-?scale-|-?translate-y-)/],
  [15, null, "scale-from-zero", "all", /(?<![\w-])scale-(\d+)\b|\bscale\(\s*(\d*\.?\d+)\s*[,)]|\bscale:\s*(\d*\.?\d+)\s*[;}]/, (m) => (m[1] === undefined ? +(m[2] ?? m[3]) : +m[1] / 100) < T("motion.scale-from-zero", "min")],
  // 2 / 4 Colour
  [2, 5, "tailwind-palette", "all", new RegExp(`\\b(bg|text|border|ring|from|via|to|fill|stroke|shadow|outline|divide|decoration|placeholder|caret|accent)-(${PALETTE})-\\d{2,3}\\b`)],
  [2, 5, "stark-white-black", "all", /\b(bg|text|border)-(white|black)\b(?!\\?\/)|\b#(fff|ffffff|000|000000|09090b)\b/i],
  [4, null, "raw-colour", "ui", /(["'`\s:(])#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(\s*[\d.]/i],
  [4, null, "raw-colour-outside-token", "style", /^(?!\s*--)[^{}]*:\s*[^;]*(#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(\s*[\d.])/i],
  [2, 5, "gradient-text", "all", /\bbg-clip-text\b|background-clip\s*:\s*text/],
  [2, 5, "neon-glow", "all", /shadow-\[0_0_(\d+)px|box-shadow\s*:\s*0\s+0\s+(\d+)px/, (m) => +(m[1] ?? m[2]) >= T("color.neon-glow", "blur")],
  [4, null, "mix-srgb", "all", /color-mix\(\s*in\s+srgb\b/],
  // 9 Spacing
  [9, null, "off-grid-px", "all", /\b-?(m|mx|my|mt|mb|ml|mr|ms|me|p|px|py|pt|pb|pl|pr|ps|pe|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|min-h|max-w|max-h|top|left|right|bottom|inset|start|end)-\[(\d+(?:\.\d+)?)px\]/, (m) => offGrid(+m[2])],
  [9, null, "off-grid-px", "style", /\b(margin|padding|gap|row-gap|column-gap)(-[a-z-]+)?\s*:\s*([^;]+)/, (m) => m[3].split(/\s+/).some((v) => /^\d+(\.\d+)?px$/.test(v) && offGrid(parseFloat(v)))],
  [9, null, "half-step-spacing", "all", /\b-?(m|mx|my|mt|mb|ml|mr|p|px|py|pt|pb|pl|pr|gap|gap-x|gap-y|space-x|space-y)-\d+\.5\b/],
  // 10 Geometry
  [10, 3, "tiny-radius", "all", /\brounded-(sm)(?![\w-])|\brounded-\[(\d+(?:\.\d+)?)(?:px)?\]|border-radius\s*:\s*(\d+(?:\.\d+)?)px/, (m) => m[1] === "sm" || (+(m[2] ?? m[3]) > 0 && +(m[2] ?? m[3]) < T("shape.tiny-radius", "min"))],
  // 11 Size
  [11, 4, "text-below-floor", "all", /\btext-\[(\d+(?:\.\d+)?)(px|rem)\]|font-size\s*:\s*(\d+(?:\.\d+)?)(px|rem)/, (m) => toPx(m) < T("size.text-below-floor", "px")],
  [11, 4, "thin-weight", "all", /\bfont-(?:thin|extralight|light)\b|font-weight\s*:\s*(\d+)/, (m, line, text, file, i, lines) => (!m[1] || +m[1] < T("size.thin-weight", "min")) && !insideFontFace(lines, i)],
  [11, 4, "icon-squint", "ui", /\bsize=\{?["']?(\d+)/, (m, line) => +m[1] < T("size.icon-squint", "px") && /lucide|Icon|<[A-Z]\w*\s[^>]*size=/.test(line)],
  // 12 Icons
  [12, 1, "emoji", "ui", /\p{Extended_Pictographic}/u, (m, line) => !/^\s*(\/\/|\*|\/\*)/.test(line) && /[^©®™‼⁉]/u.test(m[0])],
  [12, null, "non-lucide-icon-library", "ui", /from\s+["'](react-icons|@heroicons\/|@phosphor-icons\/|phosphor-react|@tabler\/icons|@mui\/icons|react-feather|@fortawesome\/|@radix-ui\/react-icons|ionicons|bootstrap-icons|@iconify\/|unplugin-icons)/],
  // 13 Typography
  [13, null, "off-system-font", "all", /font-family\s*:\s*(?!\s*(var\(--font-|inherit|initial|unset))[^;]+/, (m, line, text, file, i, lines) => !insideFontFace(lines, i)],
  [13, null, "default-font", "all", /\b(Inter|Arial|Roboto|Helvetica Neue)\b/, (m, line) => /font|family/i.test(line)],
  [13, null, "ui-italic", "all", /\bitalic\b|font-style\s*:\s*italic/, (m, line) => !/<(em|i)\b/.test(line)],
  [13, null, "heavy-weight", "all", /\bfont-(extrabold|black)\b|font-weight\s*:\s*(800|900)\b/],
  [13, null, "negative-tracking", "all", /\btracking-(tight|tighter)\b|letter-spacing\s*:\s*-/, (m, line, text, file, i, lines) => !displaySize(line, lines, i)],
  [13, null, "raw-size", "all", /\btext-(xs|sm|base|lg|[2-9]?xl)(?![\w-])|\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]|font-size\s*:\s*(?!\s*(?:var\(|inherit|initial|unset|0\b|100%|1em))[^;}]+/, (m, line) => !/^\s*--/.test(line)],
  [13, null, "px-ladder", "style", /(?<![\w-])--t-[\w-]+\s*:\s*\d*\.?\d+px/],
  [13, null, "uppercase", "all", /\buppercase\b|text-transform\s*:\s*uppercase/, (m, line, text, file, i, lines) => !/\bmicro\b/.test(line) && !(/\.micro\b/.test(lines.slice(Math.max(0, i - 4), i + 1).join("\n")))],
  // 14 Surfaces
  [14, null, "raw-z-index", "all", /\bz-(\[\d+\]|20|30|40|50)\b|z-index\s*:\s*(?!var)(\d+)/, (m) => !m[2] || +m[2] > T("surface.raw-z-index", "max")],
  [14, null, "backdrop-without-webkit", "style", /^\s*backdrop-filter\s*:/, (m, line, text, file, i, lines) => !lines.slice(Math.max(0, i - 3), i + 4).some((l) => /-webkit-backdrop-filter/.test(l))],
  [14, null, "backdrop-bounds", "style", /(?<![\w-])backdrop-filter\s*:\s*([^;}]+)/, (m) => backdropOutOfBounds(m[1])],
  [14, null, "linear-ramp", "all", /\bbg-(?:gradient-to|linear|radial|conic)(?=-|[\s"'`]|$)/], // Tailwind from-/via-/to- stops can't ease
  // 16 Access
  [16, null, "dom-title", "ui", /<(?!iframe\b)[a-z][\w-]*\b[^>]*\stitle=/],
  [16, 11, "img-no-alt", "ui", /<img\b(?![^>]*\balt=)[^>]*>/],
  [16, 11, "outline-removed", "all", /\boutline-none\b|outline\s*:\s*(none|0)\b/, (m, line, text, file, i, lines) => !/focus-visible|focus-within|data-focus-container|\bring\b|ring-/.test(styleAround(lines, i))],
  // 7 Copy
  [7, null, "hype-word", "ui", HYPE_RE, (m, line) => /["'`>]/.test(line)],
  // shortcut: single-line elements with literal text only, proper nouns in a label read as title case; upgrade with a parser.
  [7, null, "title-case", "ui", /<(?:h[1-6]|button|label|Button)\b[^>]*>([^<{]+)<\//, (m) => m[1].trim().split(/\s+/).slice(1).filter((w) => /^[A-Z][a-z]/.test(w)).length >= 2],
  [7, null, "generic-verb", "ui", new RegExp(`<(?:button|a|Button)\\b[^>]*>\\s*(?:${GENERIC_VERBS.join("|")})\\s*<\\/`)],
  [7, null, "unverified-claim", "ui", CLAIM_RE],
  [7, null, "chatty-greeting", "ui", /["'`>]\s*(Welcome back|Hi there|Hello there|Hey there)\b/i],
  [7, null, "exclamation", "ui", />[^<>{}\n]*\w![^=<>{}\n]*</],
  [7, null, "verbose-placeholder", "ui", /placeholder=["'{][^"'}]*(\.\.\.|…)["'}]/],
  [7, null, "placeholder-data", "ui", /[Ll]orem ipsum|["'`>]\s*\[X\]|\$?123,456\b/],
];
// A file that captures the pointer owns a drag, so it needs a path for the browser taking that pointer away.
const dragLost = (text) => /\bsetPointerCapture\(/.test(text) && !/pointercancel|lostpointercapture/i.test(text);
// Negative tracking is required on display text: a size at or over the display threshold, a clamp(), or .display.
const displaySize = (line, lines = [], i = 0) => {
  const ctx = [line];
  for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
    ctx.push(lines[j]);
    if (/[{}]/.test(lines[j])) break;
  }
  const block = ctx.join("\n");
  if (/clamp\(|\bdisplay\b|\btext-[3-9]xl\b/.test(block)) return true;
  const px = [...block.matchAll(/text-\[(\d+(?:\.\d+)?)px\]|font-size\s*:\s*(\d+(?:\.\d+)?)px/g)].map((m) => +(m[1] ?? m[2]));
  return px.some((n) => n >= T("type.negative-tracking", "display"));
};
const backdropOutOfBounds = (val) => {
  const blur = val.match(/\bblur\(\s*(\d+(?:\.\d+)?)px\s*\)/i);
  const sat = val.match(/\bsaturate\(\s*(\d+(?:\.\d+)?)(%?)\s*\)/i);
  const blurPx = blur ? +blur[1] : 0;
  const satVal = sat ? (sat[2] === "%" ? +sat[1] / 100 : +sat[1]) : 0;
  return blurPx > T("surface.backdrop-bounds", "blur") || satVal > T("surface.backdrop-bounds", "saturate");
};
// The arguments of the call whose "(" ends at `at`, split on top-level commas.
const callArgs = (text, at) => {
  const args = [""];
  for (let i = at, depth = 0; i < text.length; i++) {
    const c = text[i];
    if (c === ")" && depth === 0) break;
    if (c === "," && depth === 0) { args.push(""); continue; }
    if (c === "(") depth++;
    if (c === ")") depth--;
    args[args.length - 1] += c;
  }
  return args.map((a) => a.trim());
};
// Two distinct colours on fewer stops than an ease curve needs. Tailwind arbitrary values use _ for spaces.
const GRADIENT_SETUP = /^(?:(?:to|from|in|at)[\s_]|-?[\d.]+(?:deg|turn|g?rad)\b|circle|ellipse|closest-|farthest-)|[\s_]at[\s_]/;
const linearRamp = (args) => {
  const stops = GRADIENT_SETUP.test(args[0]) ? args.slice(1) : args;
  const colours = stops.filter((a) => !/^(-?[\d.]+(px|%|r?em)?|calc\(.*\))$/.test(a)).map((a) => a.replace(/([\s_]+-?[\d.]+(px|%|r?em)?)+$/, ""));
  return new Set(colours).size > 1 && stops.length < T("surface.linear-ramp", "stops");
};
// Widest hue spread, in degrees, among the oklch() stops with real chroma; 0 when fewer than two.
const hueSpread = (args) => {
  const hues = args.flatMap((a) => [...a.matchAll(/oklch\(\s*[\d.%]+\s+([\d.]+)\s+([\d.]+)/g)]).filter((m) => +m[1] > 0.02).map((m) => +m[2] % 360).sort((x, y) => x - y);
  if (hues.length < 2) return 0;
  const gaps = hues.map((h, i) => (i ? h - hues[i - 1] : hues[0] + 360 - hues.at(-1)));
  return 360 - Math.max(...gaps);
};
const insideFontFace = (lines, i) => {
  for (let j = i; j >= Math.max(0, i - 12); j--) if (lines[j].includes("{")) return /@font-face/.test(lines[j]);
  return false;
};
// Where a control's own focus ring may sit: a whole <style> block, since the ring is often on its wrapper, else the lines beside it.
const styleAround = (lines, i) => {
  let from = i, to = i;
  while (from > 0 && !/<\/?style\b/.test(lines[from])) from--;
  while (to < lines.length - 1 && !/<\/?style\b/.test(lines[to])) to++;
  const inStyle = /<style\b/.test(lines[from]) && /<\/style/.test(lines[to]);
  return (inStyle ? lines.slice(from, to) : lines.slice(Math.max(0, i - 8), i + 9)).join("\n");
};
const toPx = (m) => {
  const [n, unit] = m[1] ? [m[1], m[2]] : [m[3], m[4]];
  return unit === "rem" ? +n * 16 : +n;
};

// Lines added or changed since `ref`, per absolute path (`true` = a new file, every line). Findings elsewhere are legacy.
function changedLines(ref) {
  const git = (...a) => execFileSync("git", ["-c", "core.quotePath=false", ...a], { encoding: "utf8", maxBuffer: 1 << 28 });
  const top = git("rev-parse", "--show-toplevel").trim();
  const out = new Map(git("ls-files", "--others", "--exclude-standard", "--full-name").split("\n").filter(Boolean).map((f) => [join(top, f), true]));
  let cur = null;
  for (const l of git("diff", "-w", "-U0", "--no-color", "--no-ext-diff", ref).split("\n")) {
    const file = l.replace(/\t$/, "").match(/^\+\+\+ b\/(.+)$/); // git adds a tab after names with spaces
    if (file) { cur = new Set(); out.set(join(top, file[1]), cur); continue; }
    const hunk = cur && l.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (hunk) for (let n = 0; n < +(hunk[2] ?? 1); n++) cur.add(+hunk[1] + n);
  }
  return out;
}

const texts = new Map();
const read = (file) => {
  const path = resolve(file);
  if (!texts.has(path)) texts.set(path, readFileSync(path, "utf8"));
  return texts.get(path);
};
const declaring = [...new Set([...files, ...roots.flatMap(appAround)].map((f) => resolve(f)))];
// Files outside every contract, and a contract above another, are shared code. Two sibling apps never lend each other tokens.
const shares = (a, b) => !a || !b || inside(dirname(a.path), [dirname(b.path)]) || inside(dirname(b.path), [dirname(a.path)]);

// Everything one contract governs, judged by that contract alone.
function scanApp(contract, files, project) {
  const tokenFiles = new Set(contract?.tokenFiles);
  const landingPaths = landingFlags.concat(contract?.landing?.paths ?? []);
  const onLanding = (f) => inside(resolve(f.where.replace(/:\d+$/, "")), landingPaths);
  const findings = [];
  const declaredAnywhere = new Set(); // token names declared in CSS or set from script, across every scanned file
  const varUses = []; // [name, where, detail] for var(--x) with no fallback
  const flaggedIcons = new Set();
  const LUCIDE_IMPORT = /import\s*\{([^}]+)\}\s*from\s*["'](?:lucide(?:-react|-svelte|-vue-next|-solid|-preact)?|@lucide\/[\w-]+)["']/g;
  const primitiveTag = contract?.primitives.size ? new RegExp(`<(${[...contract.primitives.keys()].join("|")})(?:\\.\\w+)?\\b([^>]*)`) : null;
  const RESTYLE = /\b(?:class(?:Name)?)=[^>]*?(?:^|[\s"'`{:])(bg-[\w[\]/.#-]+|shadow(?:-[\w[\]/.-]+)?|ring(?:-[\w[\]/.-]+)?|border(?:-(?:[trblxyse]|\d|\[)[\w[\]/.-]*)?)(?=[\s"'`}])|\bstyle=[^>]*\b(background|border|box-shadow|boxShadow)\b/;
  const sizeValues = (text) => new Set([
    ...[...text.matchAll(/font-size\s*:\s*([^;}\n]+)/g)].map((m) => m[1].trim()),
    ...[...text.matchAll(/\btext-(xs|sm|base|lg|[2-9]?xl)(?![\w-])/g)].map((m) => `text-${m[1]}`),
    ...[...text.matchAll(/\btext-\[(\d[\w.]*|length:[^\]]+)\]/g)].map((m) => m[1]),
  ]);
  const repo = { css: 0, motion: 0, reduced: false, blur: false, reducedTransparency: false, moreContrast: false, cornerShape: false, radius: false, lucide: new Set(), strokes: new Map(), strokeNums: new Set(), sizes: new Map() };
  function readDeclarations(text) {
    if (/prefers-reduced-motion|data-motion|data-calm|useReducedMotion|MotionConfig/.test(text)) repo.reduced = true;
    if (/prefers-reduced-transparency|data-transparency|useReducedTransparency/.test(text)) repo.reducedTransparency = true;
    if (/prefers-contrast/.test(text)) repo.moreContrast = true;
    if (/corner-shape/.test(text)) repo.cornerShape = true;
    if (/\.lucide\b[^{]*\{[^}]*stroke-width/.test(text)) repo.globalStroke = true; // one stroke set app-wide counts as explicit
    for (const [, name] of text.matchAll(TOKEN_DECL)) declaredAnywhere.add(name);
    // Set from markup or script: setProperty("--x"), style={{ "--x": … }}, style:--x=, style="--x: …", `--x:${…}`
    for (const m of text.matchAll(/["'`](--[\w-]+)["'`]|style:(--[\w-]+)|["'`;]\s*(--[\w-]+)\s*:/g)) declaredAnywhere.add(m[1] ?? m[2] ?? m[3]);
  }
  for (const file of declaring) if (shares(contract, contractOf(file))) readDeclarations(read(file));
  for (const file of files) {
    const text = read(file);
    const lines = text.split("\n");
    const kinds = new Set([STYLE.has(extname(file)) ? "style" : "ui"]);
    if (/<style[\s>]/.test(text)) kinds.add("style"); // .html, .svelte, .vue carry CSS too
    const where = relative(process.cwd(), file);
    if (/(?<![\w-])backdrop-filter\s*:\s*(?!none)|\bbackdrop-blur\b/.test(text)) repo.blur = true;
    if (/border-radius|\brounded(-|\b)/.test(text)) repo.radius = true;
    if (/transition|animation|animate|motion/.test(text)) repo.motion++;
    for (const m of text.matchAll(/from\s+["'](lucide(-react|-svelte|-vue-next|-solid|-preact|-static)?|@lucide\/[\w-]+)["']/g)) repo.lucide.add(m[1]);
    for (const m of text.matchAll(/strokeWidth=\{?["']?([\d.]+)/g)) repo.strokes.set(m[1], (repo.strokes.get(m[1]) || 0) + 1);
    for (const m of text.matchAll(/strokeWidth=\{?["']?([\d.]+)|\.lucide\b[^{}]*\{[^}]*?stroke-width\s*:\s*([\d.]+)/g)) repo.strokeNums.add(m[1] ?? m[2]);
    const tokenHome = !contract || tokenFiles.has(resolve(file));
    if (!tokenFiles.has(resolve(file))) {
      const sizes = sizeValues(text);
      if (sizes.size > T("type.size-count", "max")) findings.push({ dim: 13, hl: null, check: "size-count", where, detail: `${sizes.size} text sizes: ${[...sizes].join(", ")}` });
    }
    if (kinds.has("ui") && dragLost(text)) findings.push({ dim: 15, hl: null, check: "drag-lost", where, detail: "captures the pointer but never handles pointercancel" });
    const lucideImported = /from\s*["'](lucide|@lucide\/)/.test(text);
    if (kinds.has("ui") && /^icons?\.|Icons?\.(tsx|jsx|svelte|vue)$/i.test(basename(file)) && /<path\b|\bd[=:]\s*["'`]M/.test(text) && !lucideImported) {
      flaggedIcons.add(resolve(file));
      findings.push({ dim: 12, hl: null, check: "hand-rolled", where, detail: "an icon module drawing its own SVG paths, with no Lucide import" });
    }
    const lucideNames = [...text.matchAll(LUCIDE_IMPORT)].flatMap((m) => m[1].split(",").map((n) => n.trim().split(/\s+as\s+/).pop()).filter(Boolean));
    const strokeless = lucideNames.length ? new RegExp(`<(${lucideNames.join("|")})\\b(?![^>]*\\b(strokeWidth|stroke-width|absoluteStrokeWidth))[^>]*>`) : null;
    const consumer = primitiveTag && !(contract.primitivesDir && resolve(file).startsWith(contract.primitivesDir));
    lines.forEach((line, i) => {
      if (!tokenHome && kinds.has("style")) for (const [, name] of line.matchAll(TOKEN_DECL)) if (!RUNTIME_VAR.test(name)) findings.push({ dim: 3, hl: null, check: "undeclared", where: `${where}:${i + 1}`, detail: `${name} declared outside the contract's token files` });
      if (line.length > 2000 || /^\s*(\/\/|\*|\/\*|<!--)/.test(line)) return; // minified, generated or a comment
      const at = `${where}:${i + 1}`, detail = line.trim().slice(0, 140);
      for (const [, name] of line.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) varUses.push([name, at, detail]);
      if (strokeless?.test(line)) findings.push({ dim: 12, hl: null, check: "stroke-unset", where: at, detail });
      if (consumer) {
        const tag = line.match(primitiveTag);
        if (tag && RESTYLE.test(tag[2])) findings.push({ dim: 3, hl: 9, check: "restyle", where: at, detail });
      }
      for (const [dim, hl, check, scope, re, keep] of RULES) {
        if (scope !== "all" && !kinds.has(scope)) continue;
        const m = [...line.matchAll(new RegExp(re.source, re.flags + "g"))].find((hit) => !keep || keep(hit, line, text, file, i, lines));
        if (!m) continue;
        findings.push({ dim, hl, check, where: `${where}:${i + 1}`, detail: line.trim().slice(0, 140) });
      }
    });
    for (const m of text.matchAll(/(?<![\w-])(?:linear|radial|conic)-gradient\(/g)) {
      const i = (text.slice(0, m.index).match(/\n/g) ?? []).length;
      if (lines[i].length > 2000 || /^\s*(\/\/|\*|\/\*|<!--)/.test(lines[i])) continue;
      if (/(?<![\w-])(?:-webkit-)?mask(?:-image)?\s*:[^;{}\]"'`]*$/.test(text.slice(0, m.index))) continue; // a fade mask paints nothing
      const args = callArgs(text, m.index + m[0].length);
      if (linearRamp(args)) findings.push({ dim: 14, hl: null, check: "linear-ramp", where: `${where}:${i + 1}`, detail: lines[i].trim().slice(0, 140) });
      if (hueSpread(args) > T("color.hue-gradient", "hue")) findings.push({ dim: 2, hl: null, check: "hue-gradient", where: `${where}:${i + 1}`, detail: lines[i].trim().slice(0, 140) });
    }
  }
  for (const f of contract?.tokenFiles ?? []) if (existsSync(f)) for (const [, name] of readFileSync(f, "utf8").matchAll(TOKEN_DECL)) declaredAnywhere.add(name);
  for (const [name, at, detail] of varUses) if (!declaredAnywhere.has(name) && !RUNTIME_VAR.test(name)) findings.push({ dim: 3, hl: null, check: "undefined", where: at, detail: `${name} is declared nowhere · ${detail}` });
  if (contract?.icons && contract.icons !== "lucide" && !flaggedIcons.has(contract.icons)) findings.push({ dim: 12, hl: null, check: "hand-rolled", where: relative(process.cwd(), contract.path), detail: `icons: ${relative(process.cwd(), contract.icons)} is a custom icon module, not lucide` });
  // The Button primitive: the contract's, else a Button file in a primitives folder.
  const buttonFile = contract?.primitives.get("Button") ?? files.find((f) => /(^|[\\/])primitives[\\/]Button\.(tsx|jsx|svelte|vue|astro)$/.test(f));
  if (buttonFile && existsSync(buttonFile)) {
    const text = readFileSync(buttonFile, "utf8");
    if (!/\bbtn\b|--px\b/.test(text)) {
      const fixed = text.match(/\b(px|py|p)-(\d+(?:\.\d+)?|\[[^\]]+\])|padding(?:-inline|-block)?\s*:\s*\d[^;]*/);
      findings.push({ dim: 9, hl: 2, check: "button-formula", where: relative(process.cwd(), buttonFile), detail: `no .btn formula (--py, --px)${fixed ? `; fixed padding ${fixed[0]}` : ""}` });
    }
  }
  if (repo.globalStroke) for (let i = findings.length - 1; i >= 0; i--) if (findings[i].check === "stroke-unset") findings.splice(i, 1);
  if (repo.motion && !repo.reduced) findings.push({ dim: 15, hl: null, check: "no-reduced-motion", where: project, detail: "motion is used but nothing reads prefers-reduced-motion, data-motion or data-calm" });
  if (repo.blur && !repo.reducedTransparency) findings.push({ dim: 14, hl: null, check: "no-reduced-transparency", where: project, detail: "backdrop blur is used but nothing reads prefers-reduced-transparency" });
  if (repo.blur && !repo.moreContrast) findings.push({ dim: 14, hl: null, check: "no-increased-contrast", where: project, detail: "backdrop blur is used but nothing reads prefers-contrast: more" });
  if (repo.radius && !repo.cornerShape) findings.push({ dim: 10, hl: null, check: "no-squircle", where: project, detail: "rounded corners but no corner-shape: superellipse(1.3) anywhere (desktop squircles)" });
  for (const w of repo.lucide.size ? repo.strokeNums : []) {
    const [lo, hi] = [T("icon.stroke-off-range", "min"), T("icon.stroke-off-range", "max")];
    if (+w < lo || +w > hi) findings.push({ dim: 12, hl: null, check: "stroke-off-range", where: project, detail: `stroke width ${w} is outside ${lo}–${hi}` });
  }
  if (repo.strokes.size > 1) findings.push({ dim: 12, hl: null, check: "mixed-stroke-width", where: project, detail: [...repo.strokes].map(([k, v]) => `${k} x${v}`).join(", ") });

  if (contract) {
    for (const p of validateContract(contract)) findings.push({ dim: 3, hl: null, check: "invalid", where: `${relative(process.cwd(), contract.path)} · ${p.field}`, detail: p.message });
    const declared = new Set(contract.tokenFiles.flatMap((f) => (existsSync(f) ? [...readFileSync(f, "utf8").matchAll(TOKEN_DECL)].map((m) => m[1]) : [])));
    for (const t of contract.tokenNames) if (!declared.has(t)) findings.push({ dim: 3, hl: null, check: "undeclared", where: relative(process.cwd(), contract.path), detail: `${t} is listed in the contract but declared in no token file` });
    // A colour literal is allowed only as a listed foreign colour; the rest is a contract breach, not just a raw colour.
    for (let i = findings.length - 1; i >= 0; i--) {
      const f = findings[i];
      if (f.check !== "raw-colour" && f.check !== "raw-colour-outside-token") continue;
      const hexes = [...f.detail.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0].toLowerCase());
      if (hexes.length && !/\b(rgba?|hsla?|oklch|oklab)\(/i.test(f.detail) && hexes.every((h) => contract.foreign.has(h))) findings.splice(i, 1);
      else f.check = "not-in-contract";
    }
  }
  for (const f of findings) f.id = idOf(f.check);
  const suppressed = suppress(findings, contract?.deviations);
  if (changed) {
    for (let i = findings.length - 1; i >= 0; i--) {
      const m = findings[i].where.match(/^(.*):(\d+)$/);
      const lines = m && changed.get(resolve(m[1]));
      if (!lines || (lines !== true && !lines.has(+m[2]))) findings.splice(i, 1);
    }
  }
  return { contract, files, findings, suppressed, landing: suppress(findings, LANDING, onLanding), lucide: repo.lucide };
}

const changed = since ? changedLines(since) : null;
const governed = new Map(roots.map((root) => [contractOf(root), []]));
for (const file of files) {
  const contract = contractOf(file);
  if (!governed.has(contract)) governed.set(contract, []);
  governed.get(contract).push(file);
}
if (governed.size > 1 && !governed.get(null)?.length) governed.delete(null);
const projectOf = (contract) => (governed.size === 1 ? "(project)" : contract ? `${relative(process.cwd(), dirname(contract.path)) || "."} (project)` : "(files with no contract)");
const apps = [...governed].map(([contract, own]) => scanApp(contract, own, projectOf(contract)));
const findings = apps.flatMap((app) => app.findings);
const lucide = [...new Set(apps.flatMap((app) => [...app.lucide]))];
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ files: files.length, lucide, findings }, null, 2));

const hardLines = findings.filter((f) => f.hl).length;
console.log(`Tori scan · ${files.length} files · icon packages: ${lucide.join(", ") || "no Lucide import found"}`);
console.log(`${findings.length} findings, ${hardLines} on hard lines. Evidence, not verdicts: judge each in context.`);
for (const app of apps) {
  const count = apps.length > 1 ? ` · ${app.files.length} files` : "";
  if (app.contract) console.log(`contract: ${relative(process.cwd(), app.contract.path)}${count}${since ? ` · only lines changed since ${since}` : ""}`);
  else if (count) console.log(`no contract, app rules in full${count}`);
  printSuppressed(app.suppressed, app.landing);
}
printGroupedFindings(findings, { maxPerCheck: 5, jsonOut });
console.log(`\nscan: ${findings.length} total, ${hardLines} HL`); // last, so a pipe through tail keeps it
if ((failOn === "hl" && hardLines > 0) || (failOn === "any" && findings.length > 0)) process.exit(2);
