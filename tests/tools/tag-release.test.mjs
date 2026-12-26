import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "toris-stack-tag-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  const commit = (version, note) => {
    writeFileSync(join(dir, "package.json"), JSON.stringify({ version, note }, null, 2));
    git("add", "-A");
    git("-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "-qm", note);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q");
  writeFileSync(join(dir, ".release-it.json"), readFileSync(join(ROOT, ".release-it.json")));
  mkdirSync(join(dir, ".git/bin"));
  writeFileSync(
    join(dir, ".git/bin/gh"),
    '#!/bin/sh\necho "$*" >> .git/calls\ncase "$2" in *check-runs*) printf "$CHECKS";; */git/tags) echo tagobject;; esac\n',
  );
  chmodSync(join(dir, ".git/bin/gh"), 0o755);
  const tagRelease = (checks) => {
    const env = { ...process.env, CHECKS: checks, GITHUB_REPOSITORY: "o/r", PATH: join(dir, ".git/bin") + delimiter + process.env.PATH };
    const out = execFileSync(process.execPath, [join(ROOT, "tools/tag-release.mjs")], { cwd: dir, encoding: "utf8", env });
    const log = join(dir, ".git/calls");
    return { out, calls: existsSync(log) ? readFileSync(log, "utf8") : "" };
  };
  return { git, commit, tagRelease };
}

test("tags the release commit, not a later one", () => {
  const { commit, tagRelease } = repo();
  commit("1.0.0", "old");
  const release = commit("1.1.0", "release");
  commit("1.1.0", "later work");
  const { calls } = tagRelease("success\\nsuccess\\n");
  assert.match(calls, new RegExp(`git/tags -f tag=v1\\.1\\.0 -f message=Toris Stack v1\\.1\\.0 -f object=${release} -f type=commit`));
  assert.match(calls, /git\/refs -f ref=refs\/tags\/v1\.1\.0 -f sha=tagobject/);
});

test("leaves an existing tag alone", () => {
  const { git, commit, tagRelease } = repo();
  commit("1.1.0", "release");
  git("tag", "v1.1.0");
  assert.deepEqual(tagRelease("success\\n"), { out: "v1.1.0 already exists\n", calls: "" });
});

test("refuses a shallow clone, where the oldest commit looks like the release", () => {
  const { git, commit, tagRelease } = repo();
  commit("1.1.0", "release");
  writeFileSync(git("rev-parse", "--absolute-git-dir") + "/shallow", commit("1.1.0", "later work") + "\n");
  assert.throws(() => tagRelease("success\n"), /a shallow clone hides the release commit/);
});

for (const checks of ["", "failure\\n", "success\\nfailure\\n", "null\\n"]) {
  test(`creates nothing when the release commit's checks are ${JSON.stringify(checks)}`, () => {
    const { commit, tagRelease } = repo();
    commit("1.1.0", "release");
    const { out, calls } = tagRelease(checks);
    assert.match(out, /^::warning::v1\.1\.0 not created/);
    assert.doesNotMatch(calls, /git\/(tags|refs)/);
  });
}
