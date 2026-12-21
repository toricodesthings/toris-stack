#!/usr/bin/env node
import { existsSync, readFileSync, realpathSync, readdirSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = "usage: node state-scan.mjs [--json] <path> [<path> ...]";
const EXTS = new Set([".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "tests"]);
const LIFECYCLE = new Set("loading loaded pending fetching submitting submitted saving saved ready error failed success idle done complete dirty editing authenticating authenticated".split(" "));
const FLAG_FIELDS = new Set("loading isLoading pending status phase stage step state error isError success isSuccess ready".split(" "));
const PAYLOAD_FIELDS = new Set("data result value error message reason diff items payload response".split(" "));
const PHASE_NAMES = "phase|status|state|step|stage|mode";
const DISCRIMINANT = new RegExp(`(?:\\.(?:kind|type|tag|status|state|phase|stage|step)|^(?:${PHASE_NAMES}))$`);

const isSkippedFile = (name) => /\.(?:test|spec)\.[^.]+$/.test(name) || name.endsWith(".d.ts");

function collect(path, explicit, out) {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) return out;
  if (stat.isDirectory()) {
    for (const ent of readdirSync(path)) {
      if (!SKIP_DIRS.has(ent)) collect(join(path, ent), false, out);
    }
  } else if (explicit || (EXTS.has(extname(path)) && !isSkippedFile(basename(path)))) {
    out.push(path);
  }
  return out;
}

// shortcut: regex literals are not recognised, upgrade to a tokenizer if a regex holding a quote causes a false hit.
const blank = (s) => s.replace(/[^\n]/g, " ");
export function strip(source) {
  return source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g, (m) =>
    m.startsWith("/") ? blank(m) : m[0] + blank(m.slice(1, -1)) + m.at(-1),
  );
}

const lineAt = (text, offset) => text.slice(0, offset).split("\n").length;

function blockEnd(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i;
  }
  return text.length;
}

function lineScopes(text) {
  const scopes = [], stack = [0];
  for (const [i, line] of text.split("\n").entries()) {
    scopes.push(stack.at(-1));
    for (const ch of line) {
      if (ch === "{") stack.push(i + 1);
      else if (ch === "}" && stack.length > 1) stack.pop();
    }
  }
  return scopes;
}

const BOOL_DECL = /\b(const|let|var)\s+\[?\s*([A-Za-z_$][\w$]*)[^=\n]*=\s*(useState\s*<boolean>\s*\(|(?:useState|\$state)\s*\(\s*(?:true|false)\s*\)|(?:true|false)\s*;?\s*$)/;

function boolDecl(line) {
  const m = line.match(BOOL_DECL);
  if (!m || (m[1] === "const" && /^(?:true|false)/.test(m[3]))) return null;
  const bare = m[2].replace(/^(?:is|has|was)(?=[A-Z])/, "");
  return { name: m[2], lifecycle: LIFECYCLE.has(bare.toLowerCase()), prefixed: bare !== m[2] };
}

function booleanClusters(text) {
  const scopes = lineScopes(text), groups = new Map();
  for (const [i, line] of text.split("\n").entries()) {
    const d = boolDecl(line);
    if (!d) continue;
    if (!groups.has(scopes[i])) groups.set(scopes[i], { line: i + 1, decls: [] });
    groups.get(scopes[i]).decls.push(d);
  }
  const hits = [];
  for (const { line, decls } of groups.values()) {
    const lifecycle = decls.filter((d) => d.lifecycle), prefixed = decls.filter((d) => d.prefixed);
    const cluster = lifecycle.length >= 2 ? lifecycle : prefixed.length >= 3 ? prefixed : null;
    if (cluster) hits.push({ line, rule: "boolean-cluster", message: `${cluster.length} coupled booleans (${cluster.map((d) => d.name).join(", ")}): model one discriminated state` });
  }
  return hits;
}

function bagFields(body) {
  const flags = [], payloads = [];
  for (const part of body.split(/[;,\n]/)) {
    const f = part.match(/^\s*(?:readonly\s+)?([A-Za-z_$][\w$]*)(\?)?\s*:\s*(.*)$/);
    if (!f) continue;
    if (PAYLOAD_FIELDS.has(f[1]) && (f[2] || /\|\s*(?:null|undefined)\b/.test(f[3]))) payloads.push(f[1]);
    else if (FLAG_FIELDS.has(f[1])) flags.push(f[1]);
  }
  return { flags, payloads };
}

function optionalBags(text) {
  const hits = [];
  for (const m of text.matchAll(/\b(?:type\s+[\w$]+(?:<[^>]*>)?\s*=\s*|interface\s+[\w$]+(?:<[^>]*>)?(?:\s+extends\s+[^{]+)?\s*)\{/g)) {
    const open = m.index + m[0].length - 1;
    const { flags, payloads } = bagFields(text.slice(open + 1, blockEnd(text, open)));
    if (flags.length && payloads.length) hits.push({ line: lineAt(text, m.index), rule: "optional-bag", message: `flag ${flags.join(", ")} beside optional payload ${payloads.join(", ")}: model each state as a union variant` });
  }
  return hits;
}

function withoutNestedSwitches(body) {
  const m = body.match(/\bswitch\s*\([^)]*\)\s*\{/);
  if (!m) return body;
  const end = blockEnd(body, m.index + m[0].length - 1);
  return body.slice(0, m.index) + withoutNestedSwitches(body.slice(end + 1));
}

function nonExhaustiveSwitches(text) {
  const hits = [];
  for (const m of text.matchAll(/\bswitch\s*\(([^)]*)\)\s*\{/g)) {
    const subject = m[1].trim(), open = m.index + m[0].length - 1;
    if (!DISCRIMINANT.test(subject)) continue;
    if (/:\s*never\b|assertNever|exhaustive/i.test(withoutNestedSwitches(text.slice(open + 1, blockEnd(text, open))))) continue;
    hits.push({ line: lineAt(text, m.index), rule: "non-exhaustive-switch", message: `switch (${subject}) has no never check: add const _exhaustive: never in the default arm` });
  }
  return hits;
}

function mutablePhases(text) {
  const hits = [];
  for (const m of text.matchAll(new RegExp(`\\blet\\s+(${PHASE_NAMES})\\b`, "g"))) {
    const assign = new RegExp(`(?<![.\\w$])${m[1]}\\s*(?::[^=\\n]+)?=(?!=)\\s*["'\`]`);
    const lines = new Set(text.split("\n").flatMap((l, i) => (assign.test(l) ? [i] : [])));
    if (lines.size >= 3) hits.push({ line: lineAt(text, m.index), rule: "mutable-phase-assign", message: `let ${m[1]} is set to a string at ${lines.size} places: model the phases as a union with one transition function` });
  }
  return hits;
}

const DETECTORS = [booleanClusters, optionalBags, nonExhaustiveSwitches, mutablePhases];

export function scanSource(source, file) {
  const text = strip(source);
  return DETECTORS.flatMap((detect) => detect(text)).map((h) => ({ file, ...h })).sort((a, b) => a.line - b.line);
}

function parseArgs(argv) {
  const json = argv.includes("--json"), paths = argv.filter((a) => a !== "--json");
  const bad = paths.find((p) => p.startsWith("-")) ?? paths.find((p) => !existsSync(p));
  if (bad) return { error: bad.startsWith("-") ? `unknown flag ${bad}` : `${bad} not found` };
  return paths.length ? { json, paths } : { error: "missing path" };
}

export function main(argv) {
  const args = parseArgs(argv);
  if (args.error) {
    console.error(`${args.error}\n${USAGE}`);
    return 1;
  }
  const files = args.paths.flatMap((p) => collect(p, true, []));
  const findings = files.flatMap((f) => scanSource(readFileSync(f, "utf8"), f));
  if (args.json) console.log(JSON.stringify({ filesScanned: files.length, findings }, null, 2));
  else for (const f of findings) console.log(`${f.file}:${f.line} [${f.rule}] ${f.message}`);
  if (!args.json) console.error(`state-scan · ${files.length} files · ${findings.length} findings`);
  return findings.length ? 2 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
