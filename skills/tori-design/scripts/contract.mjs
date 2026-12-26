// Reads an app's design-contract.md (format: tori-design/references/design-contract.md).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export const CONTRACT = "design-contract.md";

// Nearest contract at or above `from`, stopping at the repo root. null when there is none.
export function findContract(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(join(dir, CONTRACT))) return join(dir, CONTRACT);
    if (existsSync(join(dir, ".git")) || dirname(dir) === dir) return null;
  }
}

const NO_APPS = /^(\..*|node_modules|dist|build|coverage|out|target|gen|vendor)$/;
const APP_DEPTH = 5;

function entriesOf(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "EACCES" || error.code === "EPERM") return [];
    throw error;
  }
}

// Every app contract in `dir` or below it. A file without a `## Files` or `## Tokens` heading is documentation, not a contract.
export function contractsUnder(dir, depth = APP_DEPTH) {
  const path = join(resolve(dir), CONTRACT);
  const own = existsSync(path) && /^## (Files|Tokens)\s*$/m.test(readFileSync(path, "utf8")) ? [path] : [];
  if (!depth) return own;
  const folders = entriesOf(dir).filter((e) => e.isDirectory() && !NO_APPS.test(e.name)).map((e) => e.name).sort();
  return own.concat(folders.flatMap((name) => contractsUnder(join(dir, name), depth - 1)));
}

const list = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);

const SECTIONS = new Set(["Files", "Tokens", "Colours", "Type", "Shape", "Motion", "Primitives", "Vocabulary", "Deviations"]);
const ROLES = new Set(["ground.void", "ground.deep", "ground.base", "ink.primary", "ink.soft", "ink.muted", "accent.primary", "accent.ink", "accent.soft", "accent.on", "feedback.error", "feedback.ok", "glass.fill", "glass.rim", "shadow.ambient"]);
const THEME_ATTR = /^([a-z0-9-]+)=([a-z0-9-]+)\|([a-z0-9-]+)$/;
const COLOUR = /^(#[0-9a-f]{3,8}|(rgba?|hsla?|oklch|oklab|lab|lch|color)\(.+\))$/i;
const LADDER_MAX = 5; // design-contract.md: five sizes at most

// Every rule ID in tori-design/rules.md, the only valid deviation keys.
export const registryIds = () => new Set([...readFileSync(new URL("../rules.md", import.meta.url), "utf8").matchAll(/^\| `([a-z]+\.[a-z0-9-]+)` \|/gm)].map((m) => m[1]));

// Every way a contract can be silently wrong: a typo here would otherwise drop a whole section.
export function validateContract(c, ids = registryIds()) {
  const out = [];
  const bad = (field, message) => out.push({ field, message });
  const s = c.sections;
  const dir = dirname(c.path);
  for (const name of Object.keys(s)) if (!SECTIONS.has(name)) bad(`## ${name}`, `unknown section; expected one of ${[...SECTIONS].join(", ")}`);
  for (const [id, v] of Object.entries(s.Deviations || {})) {
    if (!ids.has(id)) bad(`Deviations.${id}`, "not a rule ID in tori-design/rules.md");
    if (!v.includes("|") || !v.split("|").slice(1).join("|").trim()) bad(`Deviations.${id}`, "needs `<value> | <reason>`");
  }
  for (const [k, v] of Object.entries(s.Colours || {})) {
    if (!k.startsWith("foreign.")) continue;
    const [lit, why] = v.split("|").map((x) => x.trim());
    if (!why) bad(`Colours.${k}`, "needs `<literal> | <why>`");
    if (!COLOUR.test(lit)) bad(`Colours.${k}`, `"${lit}" is not a colour literal`);
  }
  const files = s.Files || {};
  const paths = [...list(files.tokens).map((f) => ["Files.tokens", f]), ...(files.primitives ? [["Files.primitives", files.primitives]] : []), ...(files.icons && files.icons !== "lucide" ? [["Files.icons", files.icons]] : []), ...Object.entries(s.Primitives || {}).map(([k, f]) => [`Primitives.${k}`, f]), ...list(files.landing).filter((f) => !f.startsWith("/")).map((f) => ["Files.landing", f])];
  for (const [field, f] of paths) if (!existsSync(resolve(dir, f))) bad(field, `${f} does not exist`);
  if (list(s.Type?.ladder).length > LADDER_MAX) bad("Type.ladder", `${list(s.Type.ladder).length} sizes; ${LADDER_MAX} at most`);
  if (files["theme-attribute"] !== undefined && !THEME_ATTR.test(files["theme-attribute"])) bad("Files.theme-attribute", "must look like data-theme=light|dark");
  for (const role of Object.keys(s.Tokens || {})) if (!ROLES.has(role)) bad(`Tokens.${role}`, "not a Tori role");
  return out;
}

export function parseContract(path) {
  const sections = {};
  let cur = null;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const h = line.match(/^## (.+)$/);
    if (h) { cur = sections[h[1].trim()] = {}; continue; }
    const kv = cur && !line.startsWith("#") && line.match(/^([A-Za-z0-9_.-]+): (.*)$/);
    if (kv) cur[kv[1]] = kv[2].trim();
  }
  const dir = dirname(path);
  const get = (s) => sections[s] || {};
  const files = get("Files");
  const tokenNames = [
    ...Object.values(get("Tokens")),
    ...Object.entries(get("Colours")).filter(([k]) => k === "accent" || k === "world" || k.startsWith("supporting.")).flatMap(([, v]) => list(v.split("|")[0])),
    ...["Type", "Shape", "Motion"].flatMap((s) => Object.values(get(s)).flatMap(list)),
  ].filter((t) => /^--[\w-]+$/.test(t));
  const theme = (files["theme-attribute"] || "").match(THEME_ATTR);
  return {
    path,
    sections,
    themeAttr: theme ? { attr: theme[1], light: theme[2], dark: theme[3] } : null,
    rtl: files.rtl === "true",
    landing: files.landing === undefined ? null : {
      routes: list(files.landing).filter((f) => f.startsWith("/")),
      paths: list(files.landing).filter((f) => !f.startsWith("/")).map((f) => resolve(dir, f)),
    },
    tokenFiles: list(files.tokens).map((f) => resolve(dir, f)),
    tokenNames: [...new Set(tokenNames)],
    foreign: new Set(Object.entries(get("Colours")).filter(([k]) => k.startsWith("foreign.")).map(([, v]) => v.split("|")[0].trim().toLowerCase())),
    primitivesDir: files.primitives ? resolve(dir, files.primitives) : null,
    primitives: new Map(Object.entries(get("Primitives")).map(([name, file]) => [name, resolve(dir, file)])),
    icons: files.icons ? (files.icons === "lucide" ? "lucide" : resolve(dir, files.icons)) : null,
    fonts: list(get("Type").fonts),
    vocabulary: new Map(Object.entries(get("Vocabulary")).map(([word, use]) => [word.toLowerCase(), use])),
    deviations: new Map(Object.entries(get("Deviations")).map(([id, v]) => [id, v])),
  };
}
