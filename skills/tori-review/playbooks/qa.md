# QA

Live functional verification of a running surface: a UI, API, worker or CLI. Visual polish, spacing, contrast and motion belong to `design`. Edit zero tracked files.

**Scope:** pick one.

- **Scoped sign-off:** called by `tori-dev` `proof` on a change's done predicate and the flows it touches.
- **Exploratory audit:** called on a PR, feature, screen or already-built app.

**Modes:** Finished (`Pass`, `Issues found`, `Blocked`) or In progress (`On track`, `Issues found`, `Blocked`).

## 1. Discover Surface & Harness

Read the target repo's `.agents/skills/verify-<app>/SKILL.md` first (`Launch`, `Doctor`, `Drive`, `Evidence`, `Cleanup`). With none, read the root `AGENTS.md` for the run command, URL or entrypoint, and auth or seed notes, and record `verify-<app> missing`. Never hardcode a boot command.

## 2. Pick the Driver

- **Web UI:** a script, per [`browser.md`](../references/browser.md): one run per flow or charter that chains its steps and checks the console and network. Take a screenshot only as evidence of a finding, saved under `review/`.
- **API, worker or CLI:** drive the running process with real HTTP requests or CLI calls. Capture exit codes, headers and bodies.

## 3. Probe

- **Scoped sign-off:** exercise every flow the done predicate touches. Where state persists, reload and check it again. Require zero uncaught console errors and zero unexpected `4xx` or `5xx` responses (web UI), or zero error logs (service or CLI).
- **Exploratory audit:** write 3 to 6 short charters from the target: the core journey, invalid or boundary input, reload and back-navigation persistence, empty, loading and error states, and the auth or permission boundary when touched. Run each against the live surface. On a web UI, explore in rounds, because the first script only checks what you already expect.

## 4. Cleanup & Report

Run `Cleanup` and keep the evidence under `review/`. Report, in order:

1. **Verdict**
2. **Surface & Harness**
3. **Charters / Flows Checked**
4. **Findings:** `Severity | Flow | Repro Steps | Observed | Expected | Evidence`
5. **Runtime Signals:** console, network and log errors
6. **Not checked**
