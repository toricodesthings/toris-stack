import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { REPOS } from "../suite.mjs";

const ROOT = join(import.meta.dirname, "../..");
const HOME = process.env.TORI_EVAL_REPOS ?? join(ROOT, "..");

function run(command, args, cwd) {
  // Optional locks off: even `git status` would otherwise rewrite a source repo's index.
  const done = spawnSync(command, args, { cwd, encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } });
  if (done.status !== 0) throw new Error(`${command} ${args.join(" ")}: ${done.stderr || done.error}`);
  return done.stdout;
}
export const git = (cwd, ...args) => run("git", ["-c", "user.name=eval", "-c", "user.email=eval@localhost", ...args], cwd);

export function missingRepo(test) {
  if (!test.repo) return "";
  const found = spawnSync("git", ["cat-file", "-e", `${REPOS[test.repo]}^{commit}`], { cwd: join(HOME, test.repo) });
  return found.status === 0 ? "" : `${join(HOME, test.repo)} has no commit ${REPOS[test.repo]}`;
}

function edit(cwd, edits = []) {
  for (const [file, before, after] of edits) {
    const text = readFileSync(join(cwd, file), "utf8");
    if (text.split(before).length !== 2) throw new Error(`${file} does not hold this text exactly once: ${before.slice(0, 60)}`);
    writeFileSync(join(cwd, file), text.replace(before, () => after));
  }
}

/** Copies the links in each node_modules and mounts the package store under it read-only. */
function linkPackages(source, cwd) {
  const folders = run("find", [source, "-maxdepth", "4", "-name", "node_modules", "-prune"]).split("\n").filter(Boolean);
  return folders.flatMap((from) => {
    const to = join(cwd, relative(source, from));
    if (!existsSync(join(to, ".."))) return [];
    mkdirSync(to, { recursive: true });
    run("find", [from, "-mindepth", "1", "-maxdepth", "1", "(", "-not", "-name", ".*", "-o", "-name", ".bin", "-o", "-name", ".modules.yaml", ")", "-exec", "cp", "-a", "-t", to, "{}", "+"]);
    const store = join(from, ".pnpm");
    if (!existsSync(store)) return [];
    mkdirSync(join(to, ".pnpm"));
    return ["--ro-bind", store, join(to, ".pnpm")];
  });
}

/** A new folder holding the app, its planted bug committed and its change under review left uncommitted. */
export function workspace(test, folder) {
  const cwd = join(folder, (test.repo ?? "roomly").toLowerCase());
  mkdirSync(cwd, { recursive: true });
  if (test.repo) {
    const tar = join(folder, "source.tar");
    git(join(HOME, test.repo), "archive", "-o", tar, REPOS[test.repo]);
    run("tar", ["-xf", tar, "-C", cwd]);
    rmSync(tar);
  } else cpSync(join(ROOT, "evals/fixtures/roomly"), cwd, { recursive: true });
  git(cwd, "init", "-q", "-b", "main");
  git(cwd, "config", "user.name", "eval");
  git(cwd, "config", "user.email", "eval@localhost");
  if (test.seed) git(cwd, "apply", test.seed);
  edit(cwd, test.seedEdits);
  git(cwd, "add", "-A");
  git(cwd, "commit", "-qm", "chore: starting point");
  git(cwd, "tag", "base");
  if (test.patch) git(cwd, "apply", test.patch);
  edit(cwd, test.patchEdits);
  return { cwd, mounts: test.repo && !test.expect ? linkPackages(join(HOME, test.repo), cwd) : [] };
}

/** Grades from its own git folder, which the agent cannot write, so no config it left behind ever runs. */
export function grader(cwd, gitDir) {
  const repo = [`--git-dir=${gitDir}`, `--work-tree=${cwd}`];
  git(cwd, ...repo, "init", "-q");
  writeFileSync(join(gitDir, "info/exclude"), "node_modules\n");
  return {
    snapshot() {
      // Git runs commands named in a nested repo's config, and the agent could have written one.
      run("find", [cwd, "-mindepth", "2", "-name", ".git", "-prune", "-exec", "rm", "-rf", "{}", "+"]);
      git(cwd, ...repo, "add", "-A");
      // The real repos ignore developer-docs/, where an unwanted plan would land.
      if (existsSync(join(cwd, "developer-docs"))) git(cwd, ...repo, "add", "-Af", "developer-docs");
      return git(cwd, ...repo, "write-tree").trim();
    },
    diff: (...args) => git(cwd, ...repo, "diff", ...args),
  };
}
