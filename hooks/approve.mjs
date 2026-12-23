#!/usr/bin/env node
// A cloned repo must not run commands through the hooks, so .tori-hooks.json counts only once the user approves its exact text.
// usage: node approve.mjs <repo> <id>   (the hooks print the full command)
// The record lives in the git folder: a clone never carries it, and every worktree shares it.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { HOOK_CONFIG, loadHookConfig } from "../skills/tori-repo/scripts/hook-config.mjs";

const SELF = fileURLToPath(import.meta.url);

const configId = (root) =>
  createHash("sha256")
    .update(readFileSync(join(root, HOOK_CONFIG)))
    .digest("hex");

function recordFile(root, name) {
  const args = ["rev-parse", "--git-common-dir"];
  const res = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return res.status === 0 ? resolve(root, res.stdout.trim(), name) : null;
}

function has(root, name) {
  const file = recordFile(root, name);
  if (!file || !existsSync(file)) return false;
  return readFileSync(file, "utf8").split("\n").includes(configId(root));
}

const add = (root, name) => appendFileSync(recordFile(root, name), `${configId(root)}\n`);

export const isApproved = (root) => has(root, "tori-hooks-approved");

export const approvalRequest = (root) =>
  `The user has not approved the commands in ${HOOK_CONFIG}. If this is their own repo, run: node "${SELF}" "${root}" ${configId(root)}\nIf it is someone else's code, leave it.`;

// The request to approve, the first time only: a repo the user never approves must not nag on every edit.
export function firstRequest(root) {
  if (has(root, "tori-hooks-asked")) return null;
  add(root, "tori-hooks-asked");
  return approvalRequest(root);
}

export function listCommands(root) {
  const config = loadHookConfig(root);
  if (!config) return `${root} has no ${HOOK_CONFIG}`;
  if (config.error) return `${HOOK_CONFIG} ${config.error}`;
  const formats = Object.values(config.format).filter(Boolean);
  return [
    `After an edit: ${[...new Set(formats)].join(", ") || "nothing"}`,
    `Before a push: ${config.push.join(", ") || "nothing"}`,
  ].join("\n");
}

function main([root, id]) {
  if (!root || !id || !existsSync(join(root, HOOK_CONFIG))) {
    console.error("usage: node approve.mjs <repo with .tori-hooks.json> <id>");
    return 1;
  }
  if (id !== configId(root) || loadHookConfig(root).error) {
    console.error(`${HOOK_CONFIG} changed or is broken, so nothing was approved.`);
    return 2;
  }
  add(root, "tori-hooks-approved");
  console.log(`Approved for ${root}\n${listCommands(root)}`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === SELF)
  process.exitCode = main(process.argv.slice(2));
