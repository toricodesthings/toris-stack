// Tags the commit that released the version in package.json, once CI has passed on that commit.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const run = (command, ...args) =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const { git } = JSON.parse(readFileSync(".release-it.json", "utf8"));
const fill = (template) => template.replaceAll("${version}", version);
const tag = fill(git.tagName);
const api = `repos/${process.env.GITHUB_REPOSITORY}`;

function passed(commit) {
  const conclusions = run(
    "gh",
    "api",
    `${api}/commits/${commit}/check-runs?check_name=verify`,
    "--jq",
    ".check_runs[].conclusion",
  );
  return (
    conclusions !== "" && conclusions.split("\n").every((conclusion) => conclusion === "success")
  );
}

// GitHub can refuse a pushed tag when that commit's workflow files differ from main's, so the tag goes through the API.
function create(commit) {
  const message = fill(git.tagAnnotation);
  const fields = [`tag=${tag}`, `message=${message}`, `object=${commit}`, "type=commit"].flatMap(
    (field) => ["-f", field],
  );
  const object = run("gh", "api", `${api}/git/tags`, ...fields, "--jq", ".sha");
  run("gh", "api", `${api}/git/refs`, "-f", `ref=refs/tags/${tag}`, "-f", `sha=${object}`);
}

function main() {
  if (run("git", "tag", "--list", tag)) return `${tag} already exists`;
  if (run("git", "rev-parse", "--is-shallow-repository") === "true")
    throw new Error("a shallow clone hides the release commit");
  const commit = run(
    "git",
    "log",
    "-1",
    "--format=%H",
    `-S"version": "${version}"`,
    "--",
    "package.json",
  );
  if (!commit) throw new Error(`no commit sets version ${version}`);
  if (!passed(commit))
    return `::warning::${tag} not created: CI has not passed on its release commit ${commit}`;
  create(commit);
  return `${tag} created on ${commit}`;
}

console.log(main());
