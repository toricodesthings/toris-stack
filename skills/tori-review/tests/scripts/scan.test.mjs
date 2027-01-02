// scan.mjs with a design contract, deviations and --since. Run: node --test skills/tori-review/tests/
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCAN = join(dirname(fileURLToPath(import.meta.url)), "../../scripts/scan.mjs");
const CONTRACT = (deviations = "") => `# Design contract

## Files
tokens: src/app.css

## Tokens
ink.primary: --ink-primary

## Colours
accent: --accent
foreign.google: #4285f4 | provider mark

## Type
ladder: --t-body

## Deviations
${deviations}`;

function app(contract, extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "tori-scan-"));
  const files = {
    "design-contract.md": contract,
    "src/app.css": ":root { --t-body: 1rem; --ink-primary: #eee; --accent: #fa0; }\n",
    "src/other.css": ":root { --sneaky: 1; --radix-x: 2; }\np {\n  font-size: 13px;\n  color: #abcdef;\n}\n.g {\n  color: #4285f4;\n}\n",
    ...extra,
  };
  for (const [rel, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); }
  return dir;
}
const run = (dir, ...a) => execFileSync("node", [SCAN, "src", ...a], { cwd: dir, encoding: "utf8" });

test("contract: undeclared token, colour outside the contract, raw size; foreign colour and runtime var pass", () => {
  const out = run(app(CONTRACT()));
  assert.match(out, /token\.undeclared x1/);
  assert.match(out, /--sneaky/);
  assert.doesNotMatch(out, /--radix-x/);
  assert.match(out, /color\.not-in-contract x1/);
  assert.match(out, /#abcdef/);
  assert.doesNotMatch(out, /4285f4/);
  assert.match(out, /type\.raw-size x1/);
});

test("contract: a listed token the token file lacks is reported", () => {
  assert.match(run(app(CONTRACT().replace("--ink-primary", "--ink-gone"))), /--ink-gone is listed in the contract/);
});

test("contract: a deviation suppresses its rule ID and prints the reason", () => {
  const out = run(app(CONTRACT("type.raw-size: 13px | legacy island")));
  assert.doesNotMatch(out, /^  type\.raw-size x/m);
  assert.match(out, /suppressed by contract deviation: type\.raw-size x1 \(13px \| legacy island\)/);
});

test("contract.invalid: a typo section and an unknown deviation are reported", () => {
  const out = run(app(CONTRACT("type.raw-sise: 13px | typo").replace("## Colours", "## Colors")));
  assert.match(out, /contract\.invalid x2/);
  assert.match(out, /## Colors/);
  assert.match(out, /not a rule ID/);
});

test("rtl.*: physical CSS only in RTL apps; mirrored text and dir=auto cells everywhere", () => {
  const files = { "src/a.tsx": '<div className="ml-4 text-left">x</div>;\n<td dir="auto">x</td>;\n<p style={{ transform: "scaleX(-1)" }}>x</p>;\n' };
  const ltr = run(app(CONTRACT(), files));
  assert.doesNotMatch(ltr, /rtl\.physical-css/);
  assert.match(ltr, /rtl\.dir-auto-table x1/);
  assert.match(ltr, /rtl\.scale-x-mirror x1/);
  assert.match(run(app(CONTRACT(), files), "--rtl"), /rtl\.physical-css x1/);
  assert.match(run(app(CONTRACT().replace("tokens: src/app.css", "tokens: src/app.css\nrtl: true"), files)), /rtl\.physical-css x1/);
});

test("shell.missing-safe-area: a bottom-fixed bar without the safe-area inset", () => {
  const out = run(app(CONTRACT(), {
    "src/dock.css": ".dock {\n  position: fixed;\n  bottom: 0;\n}\n.ok {\n  position: fixed;\n  bottom: 0;\n  padding-bottom: env(safe-area-inset-bottom);\n}\n.top {\n  position: fixed;\n  top: 0;\n}\n",
    "src/Bar.tsx": 'export const B = () => <nav className="fixed bottom-0 w-full" />;\nexport const C = () => <nav className="fixed bottom-0 pb-[env(safe-area-inset-bottom)]" />;\n',
  }));
  assert.match(out, /shell\.missing-safe-area x2/);
});

test("surface.linear-ramp, shell.unstable-vh and size.thin-weight, with their allowed forms", () => {
  const out = run(app(CONTRACT(), {
    "src/other.css": "",
    "src/ramp.css": [
      ".a {\n  background: linear-gradient(\n    to bottom,\n    var(--a),\n    var(--b)\n  );\n}",
      ".eased { background: radial-gradient(circle at 0% 0%, var(--a), color-mix(in oklab, var(--a) 84%, transparent) 25%, color-mix(in oklab, var(--a) 50%, transparent) 50%, color-mix(in oklab, var(--a) 16%, transparent) 75%, transparent); }",
      ".solid { mask: linear-gradient(#000 0 0) content-box, linear-gradient(black, black); }",
      ".stripes { background: repeating-linear-gradient(45deg, var(--a), var(--b) 4px); }",
      ".shell { min-height: 100vh; }",
      ".fallback {\n  min-height: 100vh;\n  min-height: 100svh;\n}",
      ".page { height: 100dvh; }",
      ".sheet {\n  position: fixed;\n  max-height: 92dvh;\n}",
      ".light { font-weight: 300; }",
      ".body { font-weight: 400; }",
      "@font-face {\n  font-family: Sora;\n  font-weight: 100 900;\n}",
    ].join("\n") + "\n",
    "src/Hero.tsx": 'export const H = () => <><div className="bg-gradient-to-b from-[var(--a)] to-[var(--b)] h-screen font-light" /><div className="fixed h-dvh" /><div className="min-h-svh" /></>;\n',
  }));
  assert.match(out, /surface\.linear-ramp x2/);
  assert.match(out, /ramp\.css:2/);
  assert.match(out, /shell\.unstable-vh x3/);
  assert.match(out, /\[HL 4\] size\.thin-weight x2/);
});

test("--since reports only lines changed since the ref", () => {
  const dir = app(CONTRACT());
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
  git("init", "-q"); git("add", "-A"); git("commit", "-qm", "base");
  assert.match(run(dir, "--since", "HEAD"), /0 findings/);
  writeFileSync(join(dir, "src/other.css"), `${readFileSync(join(dir, "src/other.css"), "utf8")}h1 {\n  font-size: 30px;\n}\n`);
  const out = run(dir, "--since", "HEAD");
  assert.match(out, /1 findings/);
  assert.match(out, /type\.raw-size/);
  assert.doesNotMatch(out, /abcdef/);
});

test("--since ignores a line that was only re-indented, and the count is the last line", () => {
  const dir = app(CONTRACT(), { "src/a.css": ".a {\n  box-shadow: 0 0 40px #0ff;\n}\n" });
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: dir });
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "init");
  const before = run(dir).trim().split("\n").at(-1);
  assert.match(before, /^scan: [1-9]\d* total, \d+ HL$/);
  writeFileSync(join(dir, "src/a.css"), "@media (width > 1px) {\n  .a {\n    box-shadow: 0 0 40px #0ff;\n  }\n}\n");
  assert.match(run(dir, "--since", "HEAD").trim(), /scan: 0 total, 0 HL$/);
});

test("a fade mask is not a painted ramp, and a focus ring counts anywhere in the component's style", () => {
  const far = ".x { color: inherit; }\n".repeat(15);
  const dir = app(CONTRACT(), {
    "src/mask.css": ".m { mask-image: linear-gradient(to top, transparent, black 24px); }\n",
    "src/Hero.tsx": `export const A = () => <i className="[mask-image:var(--fade)] bg-[linear-gradient(90deg,#111,#222)]" />;\n`,
    "src/Field.svelte": `<input />\n<style>\ninput { outline: none; }\n${far}.wrap:focus-within { box-shadow: var(--ring); }\n</style>\n`,
    "src/Bad.svelte": `<input />\n<style>\ninput { outline: none; }\n</style>\n`,
  });
  const out = run(dir);
  assert.doesNotMatch(out, /mask\.css/);
  assert.equal(out.match(/Hero\.tsx:1/g).length, 2, "a mask beside it hides no real ramp");
  assert.doesNotMatch(out, /Field\.svelte:3/);
  assert.match(out, /Bad\.svelte:3/);
});

test("no contract: raw colours keep their own ID", () => {
  const dir = app(CONTRACT());
  execFileSync("rm", [join(dir, "design-contract.md")]);
  const out = run(dir);
  assert.match(out, /color\.raw-colour-outside-token/);
  assert.doesNotMatch(out, /token\.undeclared/);
});

test("token.undefined, color.mix-srgb, type.size-count, neon glow under 10px", () => {
  const dir = app(CONTRACT(), {
    "src/use.css": ".a {\n  color: var(--ink-primary);\n  background: var(--ghost);\n  border-color: var(--gone, red);\n  background: color-mix(in srgb, var(--accent) 50%, transparent);\n  box-shadow: 0 0 6px var(--accent);\n}\n",
    "src/sizes.tsx": `export const S = () => <><p className="text-xs" /><p className="text-sm" /><p className="text-base" /><p className="text-lg" /><p className="text-xl" /><p className="text-2xl" /></>;\n`,
    "src/set.ts": `document.body.style.setProperty("--live", "1");\n`,
    "src/live.css": ".b {\n  width: var(--live);\n}\n",
  });
  const out = run(dir);
  assert.match(out, /token\.undefined x1/);
  assert.match(out, /--ghost is declared nowhere/);
  assert.doesNotMatch(out, /--gone|--live is declared/);
  assert.match(out, /color\.mix-srgb x1/);
  assert.match(out, /type\.size-count x1/);
  assert.match(out, /color\.neon-glow x1/);
});

test("icon.hand-rolled, icon.stroke-unset, primitive.restyle, space.button-formula", () => {
  const contract = CONTRACT().replace("tokens: src/app.css", "tokens: src/app.css\nicons: lucide\nprimitives: src/primitives") + "\n## Primitives\nButton: src/primitives/Button.tsx\n";
  const dir = app(contract, {
    "src/ui/icons.ts": `export const star = '<svg><path d="M1 1L2 2"/></svg>';\n`,
    "src/Bar.tsx": `import { Check, X } from "lucide-react";\nimport { Button } from "./primitives/Button";\nexport const B = () => <>\n<Check size={16} />\n<X size={16} strokeWidth={1.6} />\n<Button className="mt-2 bg-red-500">Go</Button>\n<Button className="mt-2">Ok</Button>\n</>;\n`,
    "src/primitives/Button.tsx": `export const Button = (p: any) => <button className="px-4 py-2" {...p} />;\n`,
  });
  const out = run(dir);
  assert.match(out, /icon\.hand-rolled x1/);
  assert.match(out, /icon\.stroke-unset x1/);
  assert.match(out, /Bar\.tsx:4/);
  assert.match(out, /\[HL 9\] primitive\.restyle x1/);
  assert.match(out, /\[HL 2\] space\.button-formula x1/);
  assert.match(out, /fixed padding px-4/);
});

test("a contract whose icons is a custom module is a hand-rolled set", () => {
  const dir = app(CONTRACT().replace("tokens: src/app.css", "tokens: src/app.css\nicons: src/ui/Glyphs.tsx"));
  assert.match(run(dir), /icon\.hand-rolled x1[\s\S]*custom icon module/);
});

const runRes = (dir, ...a) => spawnSync("node", [SCAN, "src", ...a], { cwd: dir, encoding: "utf8" });

test("a path that does not exist or an unknown option exits 1, so a typo never reads as a clean scan", () => {
  const dir = app(CONTRACT(), { "src/a.tsx": '<b className="bg-white">x</b>;\n' });
  const scan = (...a) => spawnSync("node", [SCAN, ...a], { cwd: dir, encoding: "utf8" });
  assert.equal(scan("src", "--fail-on", "hl").status, 2);
  for (const [args, message] of [[["src/gone.tsx", "--fail-on", "hl"], /^src\/gone\.tsx not found/], [["src", "--fail-on=hl"], /^unknown option --fail-on=hl/]]) {
    const { status, stdout, stderr } = scan(...args);
    assert.equal(status, 1, args.join(" "));
    assert.equal(stdout, "");
    assert.match(stderr, message);
  }
});

test("--fail-on hl|any exits 2 on policy violations, 0 when clean, 1 on bad flag", () => {
  const nonHl = app(CONTRACT(), { "src/other.css": "p { font-size: 13px; }\n" });
  assert.equal(runRes(nonHl, "--fail-on", "hl").status, 0);
  assert.equal(runRes(nonHl, "--fail-on", "any").status, 2);
  assert.equal(runRes(nonHl, "--fail-on", "bogus").status, 1);

  const withHl = app(CONTRACT(), { "src/other.css": "", "src/Bad.tsx": `export const B = () => <p>Ship 🚀</p>;\n` });
  assert.equal(runRes(withHl, "--fail-on", "hl").status, 2);

  const clean = app(CONTRACT(), { "src/other.css": ".display {\n  font-size: var(--t-body);\n  letter-spacing: -0.02em;\n}\n" });
  assert.equal(runRes(clean, "--fail-on", "any").status, 0);
});

const GLOW = ".cta { box-shadow: 0 0 18px var(--accent); }\n";
const LANDING_APP = { "src/other.css": GLOW, "src/landing/hero.css": GLOW, "src/landing/Bad.tsx": `export const B = () => <p>Ship 🚀</p>;\n` };
const onlyAppGlow = (out) => {
  assert.match(out, /allowed on a landing page: color\.neon-glow x1/);
  assert.match(out, /\[HL 5\] color\.neon-glow x1\n\s+src\/other\.css/);
  assert.match(out, /icon\.emoji/);
};

test("--landing loosens only the files it names: app files stay strict, and slop stays banned in both", () => {
  const dir = app(CONTRACT(), LANDING_APP);
  assert.match(run(dir), /color\.neon-glow x2/);
  onlyAppGlow(run(dir, "--landing", "src/landing"));
});

test("a contract's landing list loosens those files with no flag, and refuses any other path", () => {
  const dir = app(CONTRACT().replace("tokens: src/app.css", "tokens: src/app.css\nlanding: /, src/landing/"), LANDING_APP);
  onlyAppGlow(run(dir));
  assert.equal(runRes(dir, "--landing", "src/landing/hero.css").status, 0);
  const leak = runRes(dir, "--landing", "src/other.css");
  assert.equal(leak.status, 1);
  assert.match(leak.stderr, /the app rules apply/);
});

test("--landing refuses a missing path and a whole app", () => {
  const dir = app(CONTRACT(), { "package.json": "{}" });
  for (const args of [["--landing"], ["--landing", "nope"], ["--landing", "."]]) assert.equal(runRes(dir, ...args).status, 1, args.join(" "));
});

test("surface.backdrop-bounds catches blur > 20px and saturate > 1.4, and backbone.css passes clean", () => {
  const dir = app(CONTRACT(), {
    "src/other.css": [
      ".ok { -webkit-backdrop-filter: blur(20px) saturate(1.4); backdrop-filter: blur(20px) saturate(1.4); }",
      ".too-blurry { -webkit-backdrop-filter: blur(28px) saturate(1.3); backdrop-filter: blur(28px) saturate(1.3); }",
      ".too-vivid { -webkit-backdrop-filter: blur(16px) saturate(1.8); backdrop-filter: blur(16px) saturate(1.8); }",
    ].join("\n") + "\n",
  });
  const out = run(dir);
  assert.match(out, /surface\.backdrop-bounds x2/);

  const backbone = join(dirname(fileURLToPath(import.meta.url)), "../../../tori-design/resources/backbone.css");
  const res = spawnSync("node", [SCAN, backbone, "--fail-on", "any"], { encoding: "utf8" });
  assert.equal(res.status, 0, res.stdout + res.stderr);
});

test("icon.stroke-off-range flags 2 and passes 1.75; motion.scale-from-zero flags scale(0.5) and passes scale-95", () => {
  const stroke = (w) => run(app(CONTRACT(), { "src/other.css": "", "src/I.tsx": `import { Check } from "lucide-react";\nexport const I = () => <Check strokeWidth={${w}} />;\n` }));
  assert.match(stroke(2), /icon\.stroke-off-range/);
  assert.doesNotMatch(stroke(1.75), /icon\.stroke-off-range/);
  const scale = (v) => run(app(CONTRACT(), { "src/other.css": `.a { transform: ${v}; }\n` }));
  assert.match(scale("scale(0.5)"), /motion\.scale-from-zero/);
  assert.match(scale("scale(0)"), /motion\.scale-from-zero/);
  assert.doesNotMatch(scale("scale(0.95)"), /motion\.scale-from-zero/);
  const tw = (c) => run(app(CONTRACT(), { "src/other.css": "", "src/T.tsx": `export const T = () => <div className="${c}" />;\n` }));
  assert.match(tw("scale-0"), /motion\.scale-from-zero/);
  assert.doesNotMatch(tw("scale-95"), /motion\.scale-from-zero/);
});

test("access.click-on-div, access.anchor-no-href and access.button-no-type flag the bad tag and pass the good one", () => {
  const scan = (files) => run(app(CONTRACT(), { "src/other.css": "", ...files }));
  const bad = scan({
    "src/A.tsx": 'export const A = () => <><div onClick={go}>Go</div><a onClick={go}>Link</a></>;\n',
    "src/primitives/Button.tsx": 'export const B = () => <button className="btn">Go</button>;\n',
  });
  for (const id of ["access.click-on-div", "access.anchor-no-href", "access.button-no-type"]) assert.match(bad, new RegExp(id.replace(".", "\\.")));
  const good = scan({
    "src/A.tsx": 'export const A = () => <><div role="button" onClick={go}>Go</div><a href="/x">Link</a><a {...props}>Spread</a><button className="x">Plain</button></>;\n',
    "src/primitives/Button.tsx": 'export const B = () => <button type="button" className="btn">Go</button>;\n',
  });
  assert.doesNotMatch(good, /access\.(click-on-div|anchor-no-href|button-no-type)/);
});

test("surface.no-reduced-transparency flags blur with no reduced-transparency block, and passes with one", () => {
  const blur = ".glass { backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }\n";
  const scan = (css) => run(app(CONTRACT(), { "src/other.css": css }));
  assert.match(scan(blur), /surface\.no-reduced-transparency/);
  assert.doesNotMatch(scan(`${blur}@media (prefers-reduced-transparency: reduce) { .glass { backdrop-filter: none; } }\n`), /surface\.no-reduced-transparency/);
});

test("copy.title-case, copy.generic-verb and copy.unverified-claim: one positive and one negative each", () => {
  const scan = (jsx) => run(app(CONTRACT(), { "src/other.css": "", "src/C.tsx": `export const C = () => <>${jsx}</>;\n` }));
  const bad = scan('<h1>Start Your Free Trial Today</h1><button>Submit</button><p>Trusted by 10,000 teams</p><p>500+ customers</p>');
  for (const id of ["copy.title-case", "copy.generic-verb", "copy.unverified-claim"]) assert.match(bad, new RegExp(id.replace(".", "\\.")));
  const good = scan('<h1>Start your free trial</h1><button>Save changes</button><p>Built for solo makers</p><h2>Using the API</h2>');
  assert.doesNotMatch(good, /copy\.(title-case|generic-verb|unverified-claim)/);
});

test("color.hue-gradient flags an oklch blue to purple gradient and passes a one-hue ramp", () => {
  const scan = (css) => run(app(CONTRACT(), { "src/other.css": css }));
  assert.match(scan(".a { background: linear-gradient(oklch(0.6 0.15 250), oklch(0.5 0.15 310)); }\n"), /color\.hue-gradient/);
  assert.doesNotMatch(scan(".a { background: linear-gradient(oklch(0.6 0.15 250), oklch(0.5 0.15 262)); }\n"), /color\.hue-gradient/);
});

test("semantic-DOM rules read past => in a handler; a chart's stroke-width is not a Lucide stroke", () => {
  const scan = (files) => run(app(CONTRACT(), { "src/other.css": "", ...files }));
  const arrow = scan({
    "src/A.tsx": 'export const A = () => <><div onClick={() => go()} role="button" tabIndex={0}>Go</div><a onClick={() => go()} href="/x">L</a><a-foo>x</a-foo></>;\n',
    "src/primitives/B.tsx": 'export const B = () => <button onClick={() => go()} type="button">Go</button>;\n',
  });
  assert.doesNotMatch(arrow, /access\.(click-on-div|anchor-no-href|button-no-type)/);
  const chart = scan({ "src/I.tsx": 'import { Check } from "lucide-react";\nexport const I = () => <Check strokeWidth={1.75} />;\n', "src/chart.css": ".line { stroke-width: 2; }\n" });
  assert.doesNotMatch(chart, /icon\.stroke-off-range/);
});

test("a narrow scan reads tokens and motion support from the whole app, and reports only what it was given", () => {
  const dir = app(CONTRACT(), {
    "package.json": "{}\n",
    "src/base.css": ":root { --lamp: 1; }\n@media (prefers-reduced-motion: reduce) {\n  a { color: #123456; }\n}\n",
    "src/ui/card.css": ".c {\n  opacity: var(--lamp);\n  width: var(--ghost);\n  transition: opacity 200ms;\n}\n",
  });
  execFileSync("rm", [join(dir, "design-contract.md")]);
  const out = execFileSync("node", [SCAN, "src/ui"], { cwd: dir, encoding: "utf8" });
  assert.match(out, /· 1 files ·/);
  assert.match(out, /--ghost is declared nowhere/);
  assert.doesNotMatch(out, /--lamp is declared|no-reduced-motion|base\.css/);
});

test("motion.raw-spring, motion.swipe-event and motion.drag-lost flag broken gestures; preset springs and a cancelled drag pass", () => {
  const bad = run(app(CONTRACT(), {
    "src/Row.tsx": 'const a = { type: "spring", stiffness: 420, damping: 40 };\nconst b = { type: "spring", visualDuration: 0.3, bounce: 0.4 };\nanimate(y, 0, { type: "spring", duration: 0.4, bounce: 0, velocity: v });\n',
    "src/Swipe.tsx": "const s = useSwipeable({ onSwipedLeft: close });\n",
    "src/Drag.tsx": "const down = (e) => el.setPointerCapture(e.pointerId);\nexport const D = () => <div onPointerDown={down} onPointerUp={end} />;\n",
  }));
  assert.match(bad, /motion\.raw-spring x3/);
  assert.match(bad, /motion\.swipe-event x1/);
  assert.match(bad, /motion\.drag-lost x1/);
  const good = run(app(CONTRACT(), {
    "src/Row.tsx": 'const GLIDE = { type: "spring", visualDuration: 0.32, bounce: 0.06 };\nanimate(y, rest, { ...GLIDE, velocity });\n',
    "src/Drag.tsx": "const down = (e) => el.setPointerCapture(e.pointerId);\nexport const D = () => <div onPointerDown={down} onPointerUp={end} onPointerCancel={end} />;\n",
    "src/Tip.tsx": "export const T = () => <span onPointerDown={hide} onPointerMove={show} />;\n",
  }));
  assert.doesNotMatch(good, /motion\.(raw-spring|swipe-event|drag-lost)/);
});

test("surface.no-increased-contrast flags blur with no prefers-contrast block, and passes with one", () => {
  const css = ".glass { -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); }\n";
  assert.match(run(app(CONTRACT(), { "src/glass.css": css })), /surface\.no-increased-contrast x1/);
  const solid = "@media (prefers-contrast: more) { .glass { backdrop-filter: none; } }\n";
  assert.doesNotMatch(run(app(CONTRACT(), { "src/glass.css": css + solid })), /surface\.no-increased-contrast/);
});

test("type.px-ladder and access.zoom-disabled flag text a reader can't enlarge; rem and a free viewport pass", () => {
  const meta = (extra) => `export const M = () => <meta name="viewport" content="width=device-width, initial-scale=1${extra}" />;\n`;
  const bad = run(app(CONTRACT(), { "src/app.css": ":root { --t-body: 16px; --ink-primary: #eee; --accent: #fa0; }\n", "src/Head.tsx": meta(", maximum-scale=1"), "src/layout.tsx": "export const viewport = { userScalable: false };\n" }));
  assert.match(bad, /type\.px-ladder x1/);
  assert.match(bad, /access\.zoom-disabled x2/);
  const good = run(app(CONTRACT(), { "src/Head.tsx": meta(", maximum-scale=5") }));
  assert.doesNotMatch(good, /type\.px-ladder|access\.zoom-disabled/);
});

test("layout.img-no-size and motion.drag-variable flag an unsized image and a drag written to a variable", () => {
  const bad = run(app(CONTRACT(), { "src/A.tsx": 'export const A = () => <img src="/a.png" alt="" />;\nel.style.setProperty("--drag-x", `${x}px`);\n' }));
  assert.match(bad, /layout\.img-no-size x1/);
  assert.match(bad, /motion\.drag-variable x1/);
  const good = run(app(CONTRACT(), { "src/A.tsx": 'export const A = () => <><img src="/a.png" alt="" width={40} height={40} /><img className="aspect-video" alt="" /><img {...p} alt="" /></>;\nel.style.translate = `${x}px 0`;\n' }));
  assert.doesNotMatch(good, /layout\.img-no-size|motion\.drag-variable/);
});

const GEM = ".gem {\n  box-shadow: 0 0 40px red;\n}\n";
const TOKENS = ":root { --t-body: 1rem; --ink-primary: #eee; --accent: #fa0; }\n";
// Two apps with their own contracts, plus a shared package that has none.
const monorepo = (extra = {}) => {
  const dir = app("", {
    "package.json": "{}\n",
    "apps/web/package.json": "{}\n",
    "apps/web/design-contract.md": CONTRACT("type.raw-size: 13px | legacy island").replace("tokens: src/app.css", "tokens: src/app.css\nlanding: /, src/landing/, ../admin/src/"),
    "apps/web/src/app.css": `${TOKENS}:root { --web-only: 1; }\n`,
    "apps/web/src/landing/hero.css": GEM,
    "apps/web/src/note.css": "p {\n  font-size: 13px;\n  color: #4285f4;\n}\n",
    "apps/admin/package.json": "{}\n",
    "apps/admin/design-contract.md": CONTRACT().replace(/^foreign\..*\n/m, ""),
    "apps/admin/src/app.css": TOKENS,
    "apps/admin/src/panel.css": `${GEM}p {\n  font-size: 13px;\n  color: #4285f4;\n  opacity: var(--web-only);\n  order: var(--shared);\n}\n`,
    "packages/ui/base.css": ":root { --shared: 1; }\n",
    ...extra,
  });
  execFileSync("rm", ["-r", join(dir, "design-contract.md"), join(dir, "src")]);
  return dir;
};
const scanJson = (dir, ...a) => {
  const res = spawnSync("node", [SCAN, ...a, "--json", "out.json"], { cwd: dir, encoding: "utf8" });
  assert.equal(res.status, 0, res.stdout + res.stderr);
  return { out: res.stdout, at: (id) => JSON.parse(readFileSync(join(dir, "out.json"), "utf8")).findings.filter((f) => f.id === id).map((f) => f.where.replace(/:\d+$/, "")) };
};

test("from a monorepo root each app is judged by its own contract, and nothing one app loosens reaches another", () => {
  const dir = monorepo();
  for (const roots of [["."], [], ["apps/web", "apps/admin", "packages"], ["apps/admin", "apps/web", "packages"]]) {
    const { out, at } = scanJson(dir, ...roots);
    const panel = "apps/admin/src/panel.css";
    assert.deepEqual(at("color.neon-glow"), [panel], "landing");
    assert.deepEqual(at("type.raw-size"), [panel], "deviation");
    assert.deepEqual(at("color.not-in-contract"), [panel], "foreign colour");
    assert.deepEqual(at("token.undefined"), [panel], "a sibling's token; the shared package's passes");
    assert.deepEqual(at("token.undeclared"), [], "each app's own token file");
    assert.match(out, /contract: apps\/web\/design-contract\.md · 3 files\nsuppressed by contract deviation: type\.raw-size x1/);
    assert.match(out, /contract: apps\/admin\/design-contract\.md · 2 files\n/);
    assert.match(out, /no contract, app rules in full · 1 files/);
  }
});

test("an app contract wins over the root's, and the root's shared tokens still count", () => {
  const dir = monorepo();
  writeFileSync(join(dir, "design-contract.md"), "# Design contract\n\n## Files\ntokens: packages/ui/base.css\nlanding: apps/admin/src/\n\n## Deviations\ncolor.neon-glow: any | root only\n");
  const { at } = scanJson(dir, ".");
  assert.deepEqual(at("color.neon-glow"), ["apps/admin/src/panel.css"]);
  assert.deepEqual(at("token.undefined"), ["apps/admin/src/panel.css"]);
});

test("--landing from the root obeys the contract of the app it names, and refuses a folder of apps", () => {
  const dir = monorepo();
  const scan = (path) => spawnSync("node", [SCAN, ".", "--landing", path], { cwd: dir, encoding: "utf8" });
  assert.equal(scan("apps/web/src/landing").status, 0);
  assert.match(scan("apps/web/src/note.css").stderr, /the app rules apply/);
  assert.match(scan("apps").stderr, /names a whole app/);
});
