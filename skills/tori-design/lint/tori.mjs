// The shared `tori/*` lint plugin (Oxlint jsPlugins, ESLint-plugin format). Covers JSX, TSX, JS, TS and Svelte.
// Rules are application-agnostic: nothing here names an app, a token or a path. Per-app inputs (token files, the
// primitives folder, font tokens, foreign colours, banned words) come from the app's design-contract.md.
// Svelte: Oxlint hands a plugin only a .svelte file's <script>, so markup and <style> are re-read with svelte/compiler,
// resolved from the linted file or the working directory; findings outside the script anchor on it and name their line.
// shortcut: jsPlugins is alpha in oxlint 1.x; if an upgrade breaks it, run these checks from a script over the same facts.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve, sep } from "node:path";
import { findContract, parseContract, validateContract } from "../scripts/contract.mjs";

// Rule -> registry IDs (tori-design/rules.md). tests/lint.test.mjs checks every ID exists.
export const COVERS = {
  "surface-tokens": ["color.tailwind-palette", "color.stark-white-black", "color.raw-colour", "color.not-in-contract"],
  "focus-ring": ["access.outline-removed"],
  layers: ["surface.raw-z-index"],
  motion: ["motion.transition-all", "motion.ease-in-entry"],
  fonts: ["type.off-system-font"],
  "raw-size": ["type.raw-size"],
  "no-dom-title": ["access.dom-title"],
  "icon-label": ["access.unnamed-icon-control"],
  "no-arbitrary-grid": ["space.off-grid-px"],
  "primitive-boundary": ["primitive.raw-control", "primitive.headless-outside-primitives"],
  "no-ui-emoji": ["icon.emoji"],
  "ui-vocabulary": ["copy.hype-word", "copy.vocabulary"],
  contract: ["contract.invalid"],
};

// ---------- contract, per linted file ----------
const contracts = new Map();
function contractFor(file) {
  const dir = dirname(file);
  if (!contracts.has(dir)) { const p = findContract(dir); contracts.set(dir, p ? parseContract(p) : null); }
  return contracts.get(dir);
}

// ---------- facts: one shape for JS-family and Svelte files ----------
const CLASS_HELPERS = new Set(["cn", "clsx", "cva", "twMerge", "classNames"]);
const COPY_ATTRS = new Set(["label", "title", "placeholder", "aria-label", "description", "alt"]);
const tokens = (text) => text.split(/\s+/).filter(Boolean);
const utility = (token) => token.slice(token.lastIndexOf(":") + 1).replace(/^!/, "");
const isComparison = (n) => n.type === "BinaryExpression" && /^[!=]==?$/.test(n.operator);
const isClassAttr = (n) => n.type === "JSXAttribute" && n.name.type === "JSXIdentifier" && n.name.name === "className" && n.value;
const lineOf = (source, offset) => source.slice(0, offset).split("\n").length;

function walk(node, visit, parent = null) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) return node.forEach((n) => walk(n, visit, parent));
  if (typeof node.type === "string") visit(node, parent);
  for (const key in node) {
    if (key === "parent" || key === "metadata" || key === "loc" || key === "range") continue;
    if (node.type === "Property" && key === "key") continue;
    if (node[key] && typeof node[key] === "object") walk(node[key], visit, typeof node.type === "string" ? node : parent);
  }
}

function strings(node, out = []) {
  if (isComparison(node)) return out;
  walk(node, (n) => {
    if (n.type === "Literal" && typeof n.value === "string") out.push(n.value);
    else if (n.type === "TemplateElement") out.push(n.value.cooked ?? n.value.raw);
    else if (n.type === "JSXText" || n.type === "Text") out.push(n.value ?? n.data);
  });
  return out;
}

const hasText = (children) => {
  let found = false;
  walk(children, (n) => {
    if (((n.type === "JSXText" || n.type === "Text") && (n.value ?? n.data).trim()) || n.type === "JSXExpressionContainer" || n.type === "ExpressionTag") found = true;
  });
  return found;
};

let svelteCompiler = null;
function parseSvelte(source, file) {
  if (!svelteCompiler) {
    for (const from of [file, resolve("x")]) {
      try { svelteCompiler = createRequire(from)("svelte/compiler"); break; } catch { /* try the next place */ }
    }
    if (!svelteCompiler) throw new Error(`tori lint: svelte/compiler is not resolvable from ${file} or ${process.cwd()}`);
  }
  return svelteCompiler.parse(source, { modern: true });
}

const cache = new Map();
function factsFor(context, program) {
  const file = context.physicalFilename;
  // Oxlint's source for a .svelte file is only its <script>; the markup and <style> need the whole file.
  const source = file.endsWith(".svelte") ? readFileSync(file, "utf8") : context.sourceCode.text;
  const key = `${file}\0${source.length}`;
  if (cache.has(key)) return cache.get(key);
  const f = { file, program, source, svelte: file.endsWith(".svelte"), classes: [], decls: [], literals: [], elements: [], texts: [], imports: [] };
  const at = (node) => ({ node: f.svelte ? program : node, line: f.svelte ? lineOf(f.source, node.start ?? 0) : null });
  const addClass = (group, text, node) => { for (const raw of tokens(text)) f.classes.push({ group, raw, token: utility(raw), ...at(node) }); };

  // JS-family AST (a Svelte file's <script> is one too)
  let depth = 0;
  const visitJs = (n, parent) => {
    if (n.type === "ImportDeclaration") f.imports.push({ source: n.source.value, ...at(n) });
    else if (n.type === "Literal" && typeof n.value === "string" && !(parent?.type === "ImportDeclaration") && !(parent?.type === "JSXAttribute")) f.literals.push({ value: n.value, ...at(n) });
    else if (n.type === "TemplateElement") f.literals.push({ value: n.value.cooked ?? n.value.raw, ...at(n) });
    else if (n.type === "JSXText") f.texts.push({ text: n.value, ...at(n) });
    else if (isClassAttr(n)) {
      if (depth++ === 0) for (const t of strings(n.value)) addClass(n, t, n);
    } else if (n.type === "CallExpression" && n.callee.type === "Identifier" && CLASS_HELPERS.has(n.callee.name)) {
      if (depth++ === 0) for (const t of strings({ type: "Args", args: n.arguments })) addClass(n, t, n);
    } else if (n.type === "JSXOpeningElement" && n.name.type === "JSXIdentifier") {
      const attrs = new Map();
      let spread = false;
      for (const a of n.attributes) {
        if (a.type === "JSXSpreadAttribute") spread = true;
        else if (a.name.type === "JSXIdentifier") attrs.set(a.name.name, { value: a.value ? strings(a.value).join("") : true, node: a });
      }
      f.elements.push({ name: n.name.name, intrinsic: /^[a-z]/.test(n.name.name), attrs, spread, text: hasText(parent?.children), ...at(n) });
    }
  };
  const seen = new WeakSet(); // the AST can reach one node by two keys
  const walkJs = (node, parent = null) => {
    if (!node || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) return node.forEach((c) => walkJs(c, parent));
    const isTop = typeof node.type === "string";
    const helper = isTop && (isClassAttr(node) || (node.type === "CallExpression" && node.callee.type === "Identifier" && CLASS_HELPERS.has(node.callee.name)));
    if (isTop) visitJs(node, parent);
    for (const key in node) {
      if (["parent", "metadata", "loc", "range"].includes(key)) continue;
      if (node.type === "Property" && key === "key") continue;
      if (node[key] && typeof node[key] === "object") walkJs(node[key], isTop ? node : parent);
    }
    if (helper) depth--;
  };
  walkJs(program);
  // JSX attribute string values (alt, aria-label, placeholder...) count as copy, not as colour literals.
  for (const el of f.elements) for (const [name, a] of el.attrs) if (COPY_ATTRS.has(name) && typeof a.value === "string") f.texts.push({ text: a.value, node: a.node, line: null });

  if (f.svelte) {
    const ast = parseSvelte(source, file);
    const sat = (n) => ({ node: program, line: lineOf(source, n.start) });
    walk(ast.fragment, (n, parent) => {
      if (n.type === "RegularElement" || n.type === "Component" || n.type === "SvelteElement") {
        const attrs = new Map();
        let spread = false;
        for (const a of n.attributes) {
          if (a.type === "SpreadAttribute") spread = true;
          else if (a.type === "Attribute") attrs.set(a.name, { value: a.value === true ? true : strings(a.value).join(""), node: a });
          else if (a.type === "ClassDirective") addClass(a, a.name, a);
        }
        const cls = n.attributes.find((a) => a.type === "Attribute" && a.name === "class" && a.value !== true);
        if (cls) for (const t of strings(cls.value)) addClass(cls, t, cls);
        for (const [name, a] of attrs) if (COPY_ATTRS.has(name) && typeof a.value === "string") f.texts.push({ text: a.value, ...sat(a.node) });
        f.elements.push({ name: n.name, intrinsic: n.type === "RegularElement", attrs, spread, text: hasText(n.fragment), ...sat(n) });
      } else if (n.type === "Text" && !/^(Attribute|StyleDirective)$/.test(parent?.type)) f.texts.push({ text: n.data, ...sat(n) });
      else if (n.type === "Text") f.literals.push({ value: n.data, ...sat(n) });
    });
    walk(ast.css, (rule) => {
      if (rule.type !== "Rule") return;
      const block = rule.block.children.filter((d) => d.type === "Declaration");
      const props = block.map((d) => d.property.toLowerCase());
      const selector = source.slice(rule.prelude.start, rule.prelude.end);
      for (const d of block) f.decls.push({ prop: d.property.toLowerCase(), value: d.value, props, selector, ...sat(d) });
    });
  }
  cache.set(key, f);
  return f;
}

// ---------- shared patterns ----------
const PALETTE = "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
const HEX = /#[0-9a-f]{3,8}\b/gi;
const COLOR_FN = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/gi;
const NEUTRAL = /^rgba?\(\s*(0\s*,?\s*0\s*,?\s*0|255\s*,?\s*255\s*,?\s*255)\s*[,/]/i; // black and white at an alpha: shadows, scrims
const rawColour = (value, contract) => {
  const hexes = [...value.matchAll(HEX)].map((m) => m[0].toLowerCase()).filter((h) => !contract?.foreign.has(h));
  return hexes.length > 0 || [...value.matchAll(COLOR_FN)].some(([fn]) => !NEUTRAL.test(fn));
};
const ctxAt = (file) => contractFor(file);
const onGrid = (px) => px <= 2 || Math.abs(px - Math.round(px / 4) * 4) < 0.01;

function rule(messages, check) {
  return {
    meta: { type: "suggestion", messages },
    create(context) {
      return {
        Program(program) {
          const f = factsFor(context, program);
          const contract = ctxAt(f.file);
          if (contract?.tokenFiles.includes(resolve(f.file))) return; // token files declare colours, sizes and fonts
          const once = new Set(); // Oxlint can hand the same JSX text node over twice
          const report = (item, messageId, data = {}) => {
            const key = `${item.node.start}:${item.line}:${messageId}:${JSON.stringify(data)}`;
            if (once.has(key)) return;
            once.add(key);
            context.report({ node: item.node, messageId, data: { ...data, where: item.line ? ` (line ${item.line})` : "" } });
          };
          check(f, { contract, report });
        },
      };
    },
  };
}

// ---------- rules ----------
const surfaceTokens = rule(
  {
    palette: '"{{token}}" is a Tailwind palette colour; use the app token{{where}}.',
    stark: '"{{token}}" is raw white or black (at any alpha); use a surface or ink token{{where}}.',
    arbitrary: '"{{token}}" is a one-off colour; use the app token{{where}}.',
    css: "{{prop}}: {{value}} is a one-off colour; use the app token{{where}}.",
    literal: '"{{value}}" is a one-off colour; use the app token or list it as a foreign colour in the contract{{where}}.',
  },
  (f, { contract, report }) => {
    for (const c of f.classes) {
      if (/^(bg|from|to|via|border|ring|text|fill|stroke|shadow|outline)-(white|black)(\/|$)/.test(c.token)) report(c, "stark", { token: c.raw });
      else if (new RegExp(`^(bg|text|border|ring|from|to|via|fill|stroke|shadow|outline|accent|caret|decoration|divide|placeholder)-(${PALETTE})-\\d{2,3}(\\/|$)`).test(c.token)) report(c, "palette", { token: c.raw });
      else if (/-\[(#|rgba?\(|hsla?\(|oklch\(|oklab\()/.test(c.token)) report(c, "arbitrary", { token: c.raw });
    }
    for (const d of f.decls) if (!d.prop.startsWith("--") && rawColour(d.value, contract)) report(d, "css", { prop: d.prop, value: d.value });
    for (const l of f.literals) if (rawColour(l.value, contract)) report(l, "literal", { value: l.value.trim().slice(0, 60) });
  },
);

const showsFocus = (t) => /(^|:)(focus|focus-visible|focus-within)(:|$)/.test(t) || t.startsWith("data-[highlighted]:");
const focusRing = rule(
  { ring: "outline removed with no focus-visible replacement in the same class list{{where}}.", css: "{{prop}} removes the focus outline with no replacement ring in this rule{{where}}." },
  (f, { report }) => {
    const groups = new Map();
    for (const c of f.classes) groups.set(c.group, [...(groups.get(c.group) || []), c]);
    for (const list of groups.values()) {
      const off = list.find((c) => /^outline-(none|hidden|0)$/.test(c.token));
      if (off && !list.some((c) => showsFocus(c.raw) && !/outline-(none|hidden|0)$/.test(c.raw))) report(off, "ring");
    }
    for (const d of f.decls) {
      if (d.prop !== "outline" && d.prop !== "outline-style" && d.prop !== "outline-width") continue;
      if (!/^(none|0|hidden)\b/.test(d.value.trim())) continue;
      if (/:focus-visible|:focus-within/.test(d.selector) || d.props.includes("box-shadow") || d.props.includes("border-color")) continue;
      report(d, "css", { prop: d.prop });
    }
  },
);

const layers = rule(
  { css: "z-index: {{value}}; use a named layer, or -1 to 10 inside one component{{where}}.", cls: '"{{token}}": use a named layer, or z-0 to z-10 inside one component{{where}}.' },
  (f, { report }) => {
    for (const d of f.decls) {
      if (d.prop !== "z-index" || d.value.trim().startsWith("var(")) continue;
      const n = Number(d.value);
      if (!Number.isInteger(n) || n < -1 || n > 10) report(d, "css", { value: d.value });
    }
    for (const c of f.classes) {
      const m = /^-?z-(\d+|\[.*\])$/.exec(c.token);
      if (m && !(Number(m[1]) <= 10)) report(c, "cls", { token: c.raw });
    }
  },
);

const motion = rule(
  { all: "Transition named properties, never all{{where}}.", easeIn: "ease-in starts slow and feels laggy on entry; use ease-out or a spring{{where}}." },
  (f, { report }) => {
    for (const d of f.decls) {
      if (/^transition(-property)?$/.test(d.prop) && /(^|[\s,])all\b/.test(d.value)) report(d, "all");
      if (/^(transition|animation)(-timing-function)?$/.test(d.prop) && /\bease-in\b(?!-)/.test(d.value) && !/pop-out|exit|leave|close/i.test(d.selector)) report(d, "easeIn");
    }
    for (const c of f.classes) {
      if (c.token === "transition-all") report(c, "all");
      if (c.token === "ease-in") report(c, "easeIn");
    }
  },
);

const fonts = rule(
  { font: "{{prop}}: {{value}}; use a font token or inherit{{where}}." },
  (f, { contract, report }) => {
    const allowed = new RegExp(`^(var\\((${contract?.fonts.length ? contract.fonts.join("|") : "--font-[\\w-]+"})\\)|inherit|initial|unset)$`);
    for (const d of f.decls) {
      if (d.prop === "font-family" && !allowed.test(d.value.trim())) report(d, "font", { prop: d.prop, value: d.value });
      if (d.prop === "font" && /["']|\b(serif|sans-serif|monospace|system-ui)\b/.test(d.value)) report(d, "font", { prop: d.prop, value: d.value });
    }
    for (const c of f.classes) if (/^font-\[["'a-z]/.test(c.token)) report(c, "font", { prop: "class", value: c.raw });
  },
);

const rawSize = rule(
  { size: '"{{value}}" is a raw text size; use a --t-* ladder token{{where}}.' },
  (f, { report }) => {
    for (const c of f.classes) if (/^text-(xs|sm|base|lg|[2-9]?xl)$/.test(c.token) || /^text-\[\d+(\.\d+)?(px|rem|em)\]$/.test(c.token)) report(c, "size", { value: c.raw });
    for (const d of f.decls) if (d.prop === "font-size" && !/^(var\(|inherit|initial|unset|0\b|100%|1em)/.test(d.value.trim())) report(d, "size", { value: d.value });
  },
);

const noDomTitle = rule(
  { title: "A native title tooltip is slow, unstyled and missing on touch; use aria-label and the tooltip primitive{{where}}." },
  (f, { report }) => {
    for (const el of f.elements) {
      const t = el.attrs.get("title");
      if (t && ((el.intrinsic && el.name !== "iframe") || el.name === "Button")) report({ node: f.svelte ? el.node : t.node, line: el.line }, "title");
    }
  },
);

const iconLabel = rule(
  { label: "An icon-only button needs an aria-label{{where}}." },
  (f, { report }) => {
    for (const el of f.elements) {
      if (el.name !== "button" && el.name !== "Button") continue;
      if (el.attrs.has("aria-label") || el.attrs.has("aria-labelledby") || el.spread || el.text) continue;
      report(el, "label");
    }
  },
);

const noArbitraryGrid = rule(
  { cls: '"{{token}}" is off the 4px grid; use the scale or a primitive size{{where}}.' },
  (f, { report }) => {
    for (const c of f.classes) {
      const m = /^-?(m|mx|my|mt|mb|ml|mr|ms|me|p|px|py|pt|pb|pl|pr|ps|pe|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|min-h|max-w|max-h|top|left|right|bottom|inset|start|end)-\[(\d+(?:\.\d+)?)(px|rem)\]$/.exec(c.token);
      if (m && !onGrid(+m[2] * (m[3] === "rem" ? 16 : 1))) report(c, "cls", { token: c.raw });
    }
    for (const d of f.decls) {
      if (!/^(margin|padding|gap|row-gap|column-gap)(-[a-z]+)?$/.test(d.prop)) continue;
      if (d.value.split(/\s+/).some((v) => /^\d+(\.\d+)?px$/.test(v) && !onGrid(parseFloat(v)))) report(d, "cls", { token: `${d.prop}: ${d.value}` });
    }
  },
);

const HEADLESS = /^(@radix-ui\/react-(?!icons)|radix-vue|reka-ui|bits-ui|melt-ui|@melt-ui\/|@kobalte\/|@headlessui\/|@ark-ui\/)/;
const CONTROLS = new Set(["button", "input", "select", "textarea", "dialog"]);
const primitiveBoundary = rule(
  { control: "A raw <{{name}}> outside the primitives folder; use the primitive{{where}}.", headless: "Import of {{source}} outside the primitives folder; only primitives touch the headless base{{where}}." },
  (f, { contract, report }) => {
    const home = contract?.primitivesDir ? contract.primitivesDir + sep : null;
    if (home ? resolve(f.file).startsWith(home) : /[\\/]primitives[\\/]/.test(f.file)) return;
    for (const el of f.elements) if (el.intrinsic && CONTROLS.has(el.name)) report(el, "control", { name: el.name });
    for (const i of f.imports) if (HEADLESS.test(i.source)) report(i, "headless", { source: i.source });
  },
);

const noUiEmoji = rule(
  { emoji: "Emoji in UI text; use a Lucide icon or remove it{{where}}." },
  (f, { report }) => {
    for (const t of f.texts) if (/\p{Extended_Pictographic}/u.test(t.text.replace(/[©®™‼⁉]/gu, ""))) report(t, "emoji");
  },
);

const HYPE = /\b(supercharge\w*|seamless\w*|unlock\w*|revolutioni[sz]\w*|game[- ]?chang\w*|next[- ]?gen|ai[- ]powered|cutting[- ]edge|blazing(ly)? fast)\b/i;
const uiVocabulary = rule(
  { hype: 'Hype word "{{word}}" in UI copy; plain domain nouns{{where}}.', banned: 'Say "{{use}}" in UI copy, not "{{word}}"{{where}}.' },
  (f, { contract, report }) => {
    for (const t of f.texts) {
      const hype = HYPE.exec(t.text);
      if (hype) report(t, "hype", { word: hype[0] });
      for (const [word, use] of contract?.vocabulary ?? []) {
        const hit = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").exec(t.text);
        if (hit) report(t, "banned", { word: hit[0], use });
      }
    }
  },
);

// Reports a malformed contract once, on the first file linted under it.
const validated = new Set();
const contractRule = {
  meta: { type: "problem", messages: { invalid: "design-contract.md {{field}}: {{message}}" } },
  create(context) {
    return {
      Program(program) {
        const contract = ctxAt(context.physicalFilename);
        if (!contract || validated.has(contract.path)) return;
        validated.add(contract.path);
        for (const p of validateContract(contract)) context.report({ node: program, messageId: "invalid", data: p });
      },
    };
  },
};

export default {
  meta: { name: "tori" },
  rules: {
    "surface-tokens": surfaceTokens,
    "focus-ring": focusRing,
    layers,
    motion,
    fonts,
    "raw-size": rawSize,
    "no-dom-title": noDomTitle,
    "icon-label": iconLabel,
    "no-arbitrary-grid": noArbitraryGrid,
    "primitive-boundary": primitiveBoundary,
    "no-ui-emoji": noUiEmoji,
    "ui-vocabulary": uiVocabulary,
    contract: contractRule,
  },
};
