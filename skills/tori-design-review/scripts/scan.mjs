// Tori Review source scan: every Tori rule that can be read straight from code.
// usage: node scan.mjs [dir or file ...] [--json out.json]
// Evidence, not verdicts: global token files may legitimately hold raw colours, and so on.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { idOf } from "./rules.mjs";

const args = process.argv.slice(2);
const jsonAt = args.indexOf("--json");
const jsonOut = jsonAt >= 0 ? args[jsonAt + 1] : null;
// Only a .json path may be overwritten, so `--json src/App.svelte` can't clobber source.
if (jsonAt >= 0 && !jsonOut?.endsWith(".json")) { console.error(`--json needs an output path ending in .json, got "${jsonOut ?? ""}"`); process.exit(1); }
const roots = args.filter((a, i) => !a.startsWith("--") && (jsonAt < 0 || i !== jsonAt + 1));
if (!roots.length) roots.push(".");

const UI = new Set([".tsx", ".jsx", ".ts", ".js", ".mjs", ".svelte", ".vue", ".astro", ".html"]);
const STYLE = new Set([".css", ".scss", ".pcss"]);
const SKIP = /(^|\/)(node_modules|dist|build|\.git|\.next|\.svelte-kit|\.output|coverage|out|target|gen|vendor)(\/|$)|\.min\.|\.d\.ts$|\.(test|spec)\.|routeTree\.gen/;

const files = [];
const walk = (p) => {
  if (SKIP.test(p)) return;
  const st = statSync(p, { throwIfNoEntry: false });
  if (!st) return;
  if (st.isDirectory()) for (const name of readdirSync(p)) walk(join(p, name));
  else if (UI.has(extname(p)) || STYLE.has(extname(p))) files.push(p);
};
roots.forEach(walk);

// [dim, hard line, check, where it applies ("ui" | "style" | "all"), regex, optional filter(match, line, text)]
const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const offGrid = (n) => n > 2 && Math.abs(n - Math.round(n / 4) * 4) > 0.01;
const PRIMITIVES = /(^|\/)primitives\//; // the one folder allowed to touch the headless base and raw controls
const RULES = [
  // 3 Harmony: build once, inherit everywhere
  [3, null, "headless-outside-primitives", "ui", /from\s+["']@radix-ui\/react-(?!icons)/, (m, line, text, file) => !PRIMITIVES.test(file.split("\\").join("/"))],
  [3, null, "raw-control", "ui", /<(button|input|select|textarea|dialog)\b/, (m, line, text, file) => !PRIMITIVES.test(file.split("\\").join("/")) && /\.(tsx|jsx|svelte|vue|astro)$/.test(file)],
  // 15 Motion
  [15, null, "transition-all", "all", /\btransition-all\b|transition(-property)?\s*:\s*all\b/],
  [15, null, "ease-in-entry", "all", /\bease-in\b(?!-out)/, (m, line) => !/pop-out|exit|leave|close/i.test(line)], // --pop-out exits are the one allowed ease-in
  [15, null, "attention-loop", "all", /\banimate-(pulse|ping|bounce)\b/],
  [15, null, "hover-scale-jump", "all", /\bhover:(-?scale-|-?translate-y-)/],
  [15, null, "scale-from-zero", "all", /\bscale-0\b|scale\(\s*0\s*\)|scale:\s*0\s*[;}]/],
  // 2 / 4 Colour
  [2, 5, "tailwind-palette", "all", new RegExp(`\\b(bg|text|border|ring|from|via|to|fill|stroke|shadow|outline|divide|decoration|placeholder|caret|accent)-(${PALETTE})-\\d{2,3}\\b`)],
  [2, 5, "stark-white-black", "all", /\b(bg|text|border)-(white|black)\b(?!\\?\/)|\b#(fff|ffffff|000|000000|09090b)\b/i],
  [4, null, "raw-colour", "ui", /(["'`\s:(])#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(\s*[\d.]/i],
  [4, null, "raw-colour-outside-token", "style", /^(?!\s*--)[^{}]*:\s*[^;]*(#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(\s*[\d.])/i],
  [2, 5, "gradient-text", "all", /\bbg-clip-text\b|background-clip\s*:\s*text/],
  [2, 5, "neon-glow", "all", /shadow-\[0_0_\d+px|box-shadow\s*:\s*0\s+0\s+\d{2,}px/],
  // 9 Spacing
  [9, null, "off-grid-px", "all", /\b-?(m|mx|my|mt|mb|ml|mr|ms|me|p|px|py|pt|pb|pl|pr|ps|pe|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|min-h|max-w|max-h|top|left|right|bottom|inset|start|end)-\[(\d+(?:\.\d+)?)px\]/, (m) => offGrid(+m[2])],
  [9, null, "off-grid-px", "style", /\b(margin|padding|gap|row-gap|column-gap)(-[a-z-]+)?\s*:\s*([^;]+)/, (m) => m[3].split(/\s+/).some((v) => /^\d+(\.\d+)?px$/.test(v) && offGrid(parseFloat(v)))],
  [9, null, "half-step-spacing", "all", /\b-?(m|mx|my|mt|mb|ml|mr|p|px|py|pt|pb|pl|pr|gap|gap-x|gap-y|space-x|space-y)-\d+\.5\b/],
  // 10 Geometry
  [10, 3, "tiny-radius", "all", /\brounded-(sm|\[[0-3](px)?\])(?![\w-])|border-radius\s*:\s*[1-3]px/],
  // 11 Size
  [11, 4, "text-below-floor", "all", /\btext-\[(\d+(?:\.\d+)?)(px|rem)\]|font-size\s*:\s*(\d+(?:\.\d+)?)(px|rem)/, (m) => toPx(m) < 10],
  [11, 4, "icon-squint", "ui", /\bsize=\{?["']?(\d+)/, (m, line) => +m[1] < 12 && /lucide|Icon|<[A-Z]\w*\s[^>]*size=/.test(line)],
  // 12 Icons
  [12, 1, "emoji", "ui", /\p{Extended_Pictographic}/u, (m, line) => !/^\s*(\/\/|\*|\/\*)/.test(line) && /[^©®™‼⁉]/u.test(m[0])],
  [12, null, "non-lucide-icon-library", "ui", /from\s+["'](react-icons|@heroicons\/|@phosphor-icons\/|phosphor-react|@tabler\/icons|@mui\/icons|react-feather|@fortawesome\/|@radix-ui\/react-icons|ionicons|bootstrap-icons|@iconify\/|unplugin-icons)/],
  // 13 Typography
  [13, null, "off-system-font", "all", /font-family\s*:\s*(?!\s*(var\(--font-|inherit|initial|unset))[^;]+/, (m, line, text, file, i, lines) => !insideFontFace(lines, i)],
  [13, null, "default-font", "all", /\b(Inter|Arial|Roboto|Helvetica Neue)\b/, (m, line) => /font|family/i.test(line)],
  [13, null, "ui-italic", "all", /\bitalic\b|font-style\s*:\s*italic/, (m, line) => !/<(em|i)\b/.test(line)],
  [13, null, "heavy-weight", "all", /\bfont-(extrabold|black)\b|font-weight\s*:\s*(800|900)\b/],
  [13, null, "negative-tracking", "all", /\btracking-(tight|tighter)\b|letter-spacing\s*:\s*-/, (m, line) => !/text-\[(3[2-9]|[4-9]\d|\d{3,})px\]|text-[3-9]xl|font-size\s*:\s*(3[2-9]|[4-9]\d)px|clamp\(|\bdisplay\b/.test(line)],
  [13, null, "uppercase", "all", /\buppercase\b|text-transform\s*:\s*uppercase/, (m, line, text, file, i, lines) => !/\bmicro\b/.test(line) && !(/\.micro\b/.test(lines.slice(Math.max(0, i - 4), i + 1).join("\n")))],
  // 14 Surfaces
  [14, null, "raw-z-index", "all", /\bz-(\[\d+\]|20|30|40|50)\b|z-index\s*:\s*(?!var)(\d+)/, (m) => !m[2] || +m[2] > 10],
  [14, null, "backdrop-without-webkit", "style", /^\s*backdrop-filter\s*:/, (m, line, text, file, i, lines) => !lines.slice(Math.max(0, i - 3), i + 4).some((l) => /-webkit-backdrop-filter/.test(l))],
  // 16 Access
  [16, null, "dom-title", "ui", /<(?!iframe\b)[a-z][\w-]*\b[^>]*\stitle=/],
  [16, 11, "img-no-alt", "ui", /<img\b(?![^>]*\balt=)[^>]*>/],
  [16, 11, "outline-removed", "all", /\boutline-none\b|outline\s*:\s*(none|0)\b/, (m, line, text, file, i, lines) => !/focus-visible|focus-within|data-focus-container|\bring\b|ring-/.test(lines.slice(Math.max(0, i - 8), i + 9).join("\n"))],
  // 7 Copy
  [7, null, "hype-word", "ui", /\b(supercharge\w*|seamless\w*|unlock\w*|revolutioni[sz]\w*|game[- ]?chang\w*|next[- ]?gen|ai[- ]powered|cutting[- ]edge|blazing(ly)? fast)\b/i, (m, line) => /["'`>]/.test(line)],
  [7, null, "chatty-greeting", "ui", /["'`>]\s*(Welcome back|Hi there|Hello there|Hey there)\b/i],
  [7, null, "exclamation", "ui", />[^<>{}\n]*\w![^=<>{}\n]*</],
  [7, null, "verbose-placeholder", "ui", /placeholder=["'{][^"'}]*(\.\.\.|…)["'}]/],
  [7, null, "placeholder-data", "ui", /[Ll]orem ipsum|["'`>]\s*\[X\]|\$?123,456\b/],
];
const insideFontFace = (lines, i) => {
  for (let j = i; j >= Math.max(0, i - 12); j--) if (lines[j].includes("{")) return /@font-face/.test(lines[j]);
  return false;
};
const toPx = (m) => {
  const [n, unit] = m[1] ? [m[1], m[2]] : [m[3], m[4]];
  return unit === "rem" ? +n * 16 : +n;
};

const findings = [];
const repo = { css: 0, motion: 0, reduced: false, cornerShape: false, radius: false, lucide: new Set(), strokes: new Map(), sizes: new Map() };
for (const file of files) {
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n");
  const kinds = new Set([STYLE.has(extname(file)) ? "style" : "ui"]);
  if (/<style[\s>]/.test(text)) kinds.add("style"); // .html, .svelte, .vue carry CSS too
  const where = relative(process.cwd(), file);
  if (/prefers-reduced-motion|data-motion|data-calm|useReducedMotion|MotionConfig/.test(text)) repo.reduced = true;
  if (/corner-shape/.test(text)) repo.cornerShape = true;
  if (/border-radius|\brounded(-|\b)/.test(text)) repo.radius = true;
  if (/transition|animation|animate|motion/.test(text)) repo.motion++;
  for (const m of text.matchAll(/from\s+["'](lucide(-react|-svelte|-vue-next|-solid|-preact|-static)?|@lucide\/[\w-]+)["']/g)) repo.lucide.add(m[1]);
  for (const m of text.matchAll(/strokeWidth=\{?["']?([\d.]+)/g)) repo.strokes.set(m[1], (repo.strokes.get(m[1]) || 0) + 1);
  lines.forEach((line, i) => {
    if (line.length > 2000 || /^\s*(\/\/|\*|\/\*|<!--)/.test(line)) return; // minified, generated or a comment
    for (const [dim, hl, check, scope, re, keep] of RULES) {
      if (scope !== "all" && !kinds.has(scope)) continue;
      const m = [...line.matchAll(new RegExp(re.source, re.flags + "g"))].find((hit) => !keep || keep(hit, line, text, file, i, lines));
      if (!m) continue;
      findings.push({ dim, hl, check, where: `${where}:${i + 1}`, detail: line.trim().slice(0, 140) });
    }
  });
}
if (repo.motion && !repo.reduced) findings.push({ dim: 15, hl: null, check: "no-reduced-motion", where: "(project)", detail: "motion is used but nothing reads prefers-reduced-motion, data-motion or data-calm" });
if (repo.radius && !repo.cornerShape) findings.push({ dim: 10, hl: null, check: "no-squircle", where: "(project)", detail: "rounded corners but no corner-shape: superellipse(1.3) anywhere (desktop squircles)" });
if (repo.strokes.size > 1) findings.push({ dim: 12, hl: null, check: "mixed-stroke-width", where: "(project)", detail: [...repo.strokes].map(([k, v]) => `${k} x${v}`).join(", ") });

for (const f of findings) f.id = idOf(f.check);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ files: files.length, lucide: [...repo.lucide], findings }, null, 2));

const DIMS = { 3: "Harmony", 2: "Never sterile", 4: "Color & accent", 7: "Element economy & copy", 9: "Spacing & symmetry", 10: "Geometry", 11: "Size & legibility", 12: "Icons", 13: "Typography", 14: "Surfaces & light", 15: "Motion", 16: "States, shell & access" };
console.log(`Tori scan · ${files.length} files · icon packages: ${[...repo.lucide].join(", ") || "no Lucide import found"}`);
console.log(`${findings.length} findings, ${findings.filter((f) => f.hl).length} on hard lines. Evidence, not verdicts: judge each in context.`);
const byDim = new Map();
for (const f of findings) byDim.set(f.dim, [...(byDim.get(f.dim) || []), f]);
for (const dim of [...byDim.keys()].sort((a, b) => a - b)) {
  console.log(`\n${dim} · ${DIMS[dim]}`);
  const byCheck = new Map();
  for (const f of byDim.get(dim)) byCheck.set(f.id, [...(byCheck.get(f.id) || []), f]);
  for (const [check, list] of byCheck) {
    console.log(`  ${list[0].hl ? `[HL ${list[0].hl}] ` : ""}${check} x${list.length}`);
    for (const f of list.slice(0, 5)) console.log(`    ${f.where} · ${f.detail}`);
    if (list.length > 5) console.log(`    ... ${list.length - 5} more${jsonOut ? ` in ${jsonOut}` : " (use --json for all)"}`);
  }
}
