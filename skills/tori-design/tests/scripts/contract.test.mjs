// Mirrors scripts/contract.mjs (convention 7).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findContract, parseContract } from "../../scripts/contract.mjs";

test("findContract walks up to git root and parseContract reads all sections", () => {
  const dir = mkdtempSync(join(tmpdir(), "tori-contract-"));
  mkdirSync(join(dir, ".git"), { recursive: true });
  mkdirSync(join(dir, "src/pages"), { recursive: true });
  const contractPath = join(dir, "design-contract.md");
  writeFileSync(
    contractPath,
    `# Design contract

## Files
tokens: src/tokens.css
primitives: src/primitives
icons: lucide

## Tokens
ink.primary: --ink-primary

## Colours
accent: --accent-primary
foreign.google: #4285F4 | brand mark

## Type
fonts: --font-display, --font-sans
ladder: --t-title, --t-body

## Primitives
Button: src/primitives/Button.tsx

## Vocabulary
login: sign in

## Deviations
type.raw-size: legacy island
`,
  );

  assert.equal(findContract(join(dir, "src/pages")), contractPath);
  const c = parseContract(contractPath);
  assert.deepEqual(c.tokenFiles, [join(dir, "src/tokens.css")]);
  assert.ok(c.tokenNames.includes("--ink-primary") && c.tokenNames.includes("--accent-primary") && c.tokenNames.includes("--t-title"));
  assert.ok(c.foreign.has("#4285f4"));
  assert.equal(c.primitivesDir, join(dir, "src/primitives"));
  assert.equal(c.primitives.get("Button"), join(dir, "src/primitives/Button.tsx"));
  assert.equal(c.icons, "lucide");
  assert.deepEqual(c.fonts, ["--font-display", "--font-sans"]);
  assert.equal(c.vocabulary.get("login"), "sign in");
  assert.equal(c.deviations.get("type.raw-size"), "legacy island");
});
