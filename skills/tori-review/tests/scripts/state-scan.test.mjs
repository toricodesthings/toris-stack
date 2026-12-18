import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const BIN = fileURLToPath(new URL("../../scripts/state-scan.mjs", import.meta.url));
const run = (args) => spawnSync("node", [BIN, ...args], { encoding: "utf8" });
const dir = mkdtempSync(join(tmpdir(), "state-scan-"));
const fixture = (name, source) => {
  const p = join(dir, name);
  writeFileSync(p, source);
  return p;
};

const CLEAN = `type State = { kind: "idle" } | { kind: "ready"; data: string } | { kind: "failed"; reason: string };
export function label(s: State): string {
  switch (s.kind) {
    case "idle": return "idle";
    case "ready": return s.data;
    case "failed": return s.reason;
    default: {
      const _exhaustive: never = s;
      return _exhaustive;
    }
  }
}
`;

const POSITIVE = {
  "boolean-cluster": `function Form() {
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
}
`,
  "optional-bag": "type DiffState = { loading: boolean; diff?: GitDiff; error?: string };\n",
  "non-exhaustive-switch": `function label(s) {
  switch (s.status) {
    case "ok": return 1;
    default: return 0;
  }
}
`,
  "mutable-phase-assign": `let phase = "idle";
function start() { phase = "running"; }
function stop() { phase = "stopped"; }
`,
};

test("usage errors exit 1: no args, unknown flag, missing path", () => {
  assert.equal(run([]).status, 1);
  assert.equal(run(["--nope", dir]).status, 1);
  assert.equal(run([join(dir, "missing.ts")]).status, 1);
});

test("clean discriminated union with an exhaustive never check exits 0", () => {
  assert.equal(run([fixture("clean.ts", CLEAN)]).status, 0);
});

for (const [rule, source] of Object.entries(POSITIVE)) {
  test(`${rule} fixture exits 2 and reports only that rule`, () => {
    const r = run(["--json", fixture(`${rule}.ts`, source)]);
    assert.equal(r.status, 2);
    assert.deepEqual([...new Set(JSON.parse(r.stdout).findings.map((f) => f.rule))], [rule]);
    assert.match(run([join(dir, `${rule}.ts`)]).stdout, new RegExp(`:\\d+ \\[${rule}\\] `));
  });
}

test("a never check inside a nested switch does not cover the outer switch", () => {
  const nested = fixture("nested.ts", "function f(a, b) {\n  switch (a.type) {\n    case 1:\n      switch (b.kind) {\n        default: { const _e: never = b; }\n      }\n  }\n}\n");
  const out = JSON.parse(run(["--json", nested]).stdout);
  assert.deepEqual(out.findings.map((f) => [f.line, f.rule]), [[2, "non-exhaustive-switch"]]);
});

test("orthogonal UI booleans and mentions inside comments or strings exit 0", () => {
  const orthogonal = fixture("orthogonal.tsx", "function Bar() {\n  const [isDark, setDark] = useState(false);\n  const [showHelp, setHelp] = useState(false);\n}\n");
  const quoted = fixture("quoted.ts", '// const [isLoading] = useState(false);\n/* const [isSaving] = useState(false); */\nconst doc = "const [hasError] = useState(false); const [isReady] = useState(false);";\n');
  assert.equal(run([orthogonal, quoted]).status, 0);
});

test("--json reports filesScanned and file, line, rule, message per finding", () => {
  const out = JSON.parse(run(["--json", join(dir, "optional-bag.ts")]).stdout);
  assert.equal(out.filesScanned, 1);
  assert.deepEqual(Object.keys(out.findings[0]).sort(), ["file", "line", "message", "rule"]);
  assert.equal(out.findings[0].line, 1);
});

test("a directory walk scans src/ and skips tests/ and *.test.ts", () => {
  const root = mkdtempSync(join(tmpdir(), "state-walk-"));
  for (const d of ["src", "tests", "node_modules/pkg"]) mkdirSync(join(root, d), { recursive: true });
  writeFileSync(join(root, "src/bag.ts"), POSITIVE["optional-bag"]);
  writeFileSync(join(root, "src/bag.test.ts"), POSITIVE["optional-bag"]);
  writeFileSync(join(root, "tests/bag.ts"), POSITIVE["optional-bag"]);
  writeFileSync(join(root, "node_modules/pkg/bag.ts"), POSITIVE["optional-bag"]);
  symlinkSync(join(root, "gone"), join(root, "src/dangling"));
  const out = JSON.parse(run(["--json", root]).stdout);
  assert.equal(out.filesScanned, 1);
  assert.deepEqual(out.findings.map((f) => f.file), [join(root, "src/bag.ts")]);
});
