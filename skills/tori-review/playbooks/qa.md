# QA

Live functional verification of a running surface: a UI, API, worker or CLI. Visual polish, spacing, contrast and motion belong to `design`. Edit zero tracked files.

**Scope:** pick one.

- **Scoped sign-off:** called by `tori-dev` `proof` on a change's done predicate and the flows it touches.
- **Exploratory audit:** called on a PR, feature, screen or already-built app.

**Modes:** Finished (`Pass`, `Issues found`, `Blocked`) or In progress (`On track`, `Issues found`, `Blocked`).

## 1. Discover Surface & Harness

Read the target repo's `.agents/skills/verify-<app>/SKILL.md` first (`Launch`, `Doctor`, `Drive`, `Evidence`, `Cleanup`). With none, read the root `AGENTS.md` for the run command, URL or entrypoint, and auth or seed notes, and record `verify-<app> missing`. Never hardcode a boot command.

## 2. Pick the Driver

- **Web UI:** two passes, per [`browser.md`](../references/browser.md). **Check** the flows you can name with a script that also watches the console and network. Then **explore** in the Playwright MCP for what nobody named. Take a screenshot only as evidence of a finding, saved under `review/`.
- **API, worker or CLI:** drive the running process with real HTTP requests or CLI calls. Capture exit codes, headers and bodies.

## 3. Probe

- **Scoped sign-off:** exercise every flow the done predicate touches. Where state persists, reload and check it again. Require zero uncaught console errors and zero unexpected `4xx` or `5xx` responses (web UI), or zero error logs (service or CLI). When the diff touches UI code, even one that claims no behavior change, add one exploring charter on the parts it touches: leave halfway, cancel and reopen, repeat it, change the order, go back, reload, and reach it by its other entry points.
- **Exploratory audit:** write 3 to 6 short charters from the target: the core journey, invalid or boundary input, reload and back-navigation persistence, empty, loading and error states, and the auth or permission boundary when touched. Run each against the live surface. On a web UI, explore every charter, and script only the core journey.

**Exploring a web UI:**

- Stay inside the charter, and aim for 15 MCP calls or fewer on each. List what you had no calls left for under **Not checked**.
- A finding counts once a script under `review/` reproduces it, so the fix can rerun it. When no script can, report it as `unreproduced` with the exact steps. Never drop it.

## 4. Cleanup & Report

Run `Cleanup` and keep the evidence under `review/`. Report, in order:

1. **Verdict**
2. **Surface & Harness**
3. **Charters / Flows Checked**
4. **Findings:** `Severity | Flow | Repro Steps | Observed | Expected | Evidence`
5. **Runtime Signals:** console, network and log errors
6. **Not checked**
