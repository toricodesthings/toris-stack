// Mirrors hooks/shell.mjs. Bash itself decides what runs: a stub `git` records its calls, and the reader must agree.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { matchDeniedShell } from "../../hooks/tori-hook.mjs";

const HARD = "git reset --hard";
const bin = mkdtempSync(join(tmpdir(), "tori-shell-"));
writeFileSync(join(bin, "git"), '#!/bin/sh\necho "$*" >> "$CALLS"\n', { mode: 0o755 });

function bashRuns(command) {
  const log = join(mkdtempSync(join(tmpdir(), "tori-calls-")), "log");
  const env = { PATH: `${bin}:/usr/bin:/bin`, CALLS: log };
  spawnSync("bash", ["-c", command], { env, input: "" });
  return existsSync(log) && /^reset --hard/m.test(readFileSync(log, "utf8"));
}

test("the reader and bash agree on which commands run", () => {
  const commands = [
    `# don't keep these\n${HARD}\necho 'done'`,
    `echo $'it\\'s'; ${HARD}; echo 'x'`,
    `echo it\\'s; ${HARD}`,
    `echo a#b; ${HARD}`,
    `echo $((1<<2))\n${HARD}`,
    `cat <<<x\n${HARD}`,
    `cat <<A <<'B'\nit's\nA\n(\nB\n${HARD}`,
    `cat > /dev/null <<'END-X'\ndon't ${HARD}\nEND-X`,
    `cat > /dev/null <<\\E\n$(${HARD})\nE`,
    `cat > /dev/null <<E\n$(${HARD})\nE`,
    `cat > /dev/null <<E\n${HARD}\nE`,
    `cat <<'E' | bash\n${HARD}\nE`,
    `source /dev/stdin <<'E'\n${HARD}\nE`,
    `eval "$(cat <<'E'\n${HARD}\nE\n)"`,
    `bash -c 'echo "a"; ${HARD}'`,
    `echo "$( (echo a); ${HARD} )"`,
    `((echo a); ${HARD})`,
    `echo "\`${HARD}\`"`,
    `f() { ${HARD}; }; f`,
    `case x in x) ${HARD};; esac`,
    `if true; then ${HARD}; fi`,
    "git reset \\\n  --hard",
    "git reset &>/dev/null --hard",
    `echo "${HARD}"`,
    `echo ${HARD}`,
    `git commit -m "$(cat <<'E'\nit's ${HARD} (\nE\n)"`,
    `git status # ${HARD}`,
    `git add . && git commit -m "$(cat <<'E'\nwhy \`${HARD}\` is refused (\nE\n)"`,
    `git add . && git commit -F - <<'E'\n${HARD}\nE`,
    `bash -c true; cat > /dev/null <<'E'\n${HARD}\nE`,
    `a=abcdefgh; echo \${a:1<<2}\n${HARD}`,
    `2>/dev/null ${HARD}`,
  ];
  for (const command of commands)
    assert.equal(matchDeniedShell(command) !== null, bashRuns(command), command);
});

test("a command of 200 KB is read in seconds at worst", () => {
  const long = [
    `cat > a.cpp <<'END-CPP'\n${"  out << a << b;\n".repeat(12_000)}END-CPP`,
    `echo "${'\\"'.repeat(100_000)}`,
    "'\"".repeat(100_000),
    "<<E\n".repeat(50_000),
    "$(".repeat(100_000),
    "(".repeat(200_000),
    `bash <<'E'\n${"ls\n".repeat(60_000)}E`,
    `${'"$('.repeat(8)}${"a ".repeat(40_000)}`,
  ];
  for (const command of long) {
    const began = performance.now();
    matchDeniedShell(command);
    assert.ok(performance.now() - began < 4_000, command.slice(0, 20));
  }
});
