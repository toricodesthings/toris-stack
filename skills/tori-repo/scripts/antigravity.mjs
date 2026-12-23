// Antigravity never loads an AGENTS.md below the folder it was opened in, so each one gets a rule that includes it when a file there is touched.
// usage: node antigravity.mjs [repo]   (default: .)   writes .agents/rules/<folder>.md; exit 1 usage error, 2 a hand-written file is in the way
// https://antigravity.google/docs/rules.md: an include resolves from the rule file's folder, and a rule is cut at 24,000 bytes.
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RULES_DIR = ".agents/rules";
export const RULE_MAX_BYTES = 24_000;

// shortcut: a folder name with a closing parenthesis ends the include early, move that AGENTS.md up when Antigravity must load it
export const ruleFor = (dir) => ({
  path: `${RULES_DIR}/${dir.replaceAll("/", "--")}.md`,
  text: `---\ntrigger: glob\nglobs: "${dir.replace(/[[\]{}*,]/g, "?")}/**"\n---\n\n@[AGENTS.md](../../${dir}/AGENTS.md)\n`,
});
export const isPointer = (text) => /^---\ntrigger: glob\nglobs: "[^"\n]*"\n---\n\n@\[AGENTS\.md\]\(\S+\)\n$/.test(text);

export function writeRules(root, dirs) {
  const blocked = [], written = [];
  for (const { path, text } of dirs.map(ruleFor)) {
    const file = join(root, path), now = existsSync(file) ? readFileSync(file, "utf8") : null;
    if (now === text) continue;
    if (now !== null && !isPointer(now)) { blocked.push(path); continue; }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
    written.push(path);
  }
  return { blocked, written };
}

function run(repo, scan) {
  const { blocked, written } = writeRules(resolve(repo), scan(repo).ruleDirs);
  for (const path of written) console.log(`wrote ${path}`);
  for (const path of blocked) console.error(`${path} holds its own text: move it into the nearest AGENTS.md, delete the file, and run this again`);
  process.exitCode = blocked.length ? 2 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [repo = ".", ...rest] = process.argv.slice(2);
  if (rest.length || repo.startsWith("-") || !existsSync(repo)) {
    console.error("usage: node antigravity.mjs [repo]");
    process.exit(1);
  }
  // scan.mjs imports this file, so it can only load once this file has finished.
  import("./scan.mjs").then(({ scan }) => run(repo, scan));
}
