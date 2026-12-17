// Mirrors scripts/contract.mjs (convention 7).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { findContract, parseContract, validateContract } from "../../scripts/contract.mjs";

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

const VALID = `# Design contract

## Files
tokens: tokens.css
primitives: src/primitives
icons: lucide
theme-attribute: data-theme=light|dark

## Tokens
ink.primary: --ink-primary

## Colours
foreign.google: #4285f4 | brand mark

## Type
ladder: --t-title, --t-body

## Primitives
Button: src/primitives/Button.tsx

## Deviations
type.raw-size: 13px | legacy island
`;
function contractAt(text) {
  const dir = mkdtempSync(join(tmpdir(), "tori-contract-"));
  mkdirSync(join(dir, "src/primitives"), { recursive: true });
  writeFileSync(join(dir, "tokens.css"), "");
  writeFileSync(join(dir, "src/primitives/Button.tsx"), "");
  writeFileSync(join(dir, "design-contract.md"), text);
  return parseContract(join(dir, "design-contract.md"));
}
const fields = (text) => validateContract(contractAt(text)).map((p) => p.field);

test("validateContract: a full valid contract has no problems and parses theme-attribute", () => {
  const c = contractAt(VALID);
  assert.deepEqual(validateContract(c), []);
  assert.deepEqual(c.themeAttr, { attr: "data-theme", light: "light", dark: "dark" });
});

test("validateContract catches every silent mistake", () => {
  assert.deepEqual(fields(VALID.replace("## Colours", "## Colors")), ["## Colors"]);
  assert.deepEqual(fields(VALID.replace("type.raw-size:", "type.raw-sise:")), ["Deviations.type.raw-sise"]);
  assert.deepEqual(fields(VALID.replace("13px | legacy island", "13px")), ["Deviations.type.raw-size"]);
  assert.deepEqual(fields(VALID.replace("#4285f4 | brand mark", "blue")), ["Colours.foreign.google", "Colours.foreign.google"]);
  assert.deepEqual(fields(VALID.replace("tokens: tokens.css", "tokens: gone.css")), ["Files.tokens"]);
  assert.deepEqual(fields(VALID.replace("Button.tsx", "Gone.tsx")), ["Primitives.Button"]);
  assert.deepEqual(fields(VALID.replace("--t-title, --t-body", "--a, --b, --c, --d, --e, --f")), ["Type.ladder"]);
  assert.deepEqual(fields(VALID.replace("data-theme=light|dark", "data-theme")), ["Files.theme-attribute"]);
  assert.deepEqual(fields(VALID.replace("ink.primary:", "ink.main:")), ["Tokens.ink.main"]);
});
