# Harness

Create or maintain the project-local verification harness at `.agents/skills/verify-<app>/SKILL.md`, with a `.claude/skills/verify-<app>` symlink beside it. The harness is model-invocable, and its `description` stays at or under 400 chars.

## Create

1. Read how the app boots, where it listens, and how a user or caller drives it.
2. Write the five H2 sections, in order:
   - `Launch`: the command that starts the app, in a fenced block.
   - `Doctor`: the command that proves it is up, in a fenced block.
   - `Drive`: the steps that exercise the change, as a fenced block. For a web UI that is a script, per [`browser.md`](../../tori-review/references/browser.md); an ordered list of Playwright MCP steps is only for design work.
   - `Evidence`: what to capture and where, as a fenced block or an ordered list. A UI repo's harness also runs `node <tori-review>/scripts/measure.mjs <url> --matrix --fail-on hl`, with `--contract <app>/design-contract.md` in a monorepo (`check-harness.mjs` enforces it).
   - `Cleanup`: the command that stops it, in a fenced block, and a line stating that captured evidence is kept.
3. Run `node <tori-dev>/scripts/check-harness.mjs .agents/skills/verify-<app>/SKILL.md` until it exits `0`.
4. Run the harness end to end once and confirm `Cleanup` kept the evidence.

## Maintain

1. Rerun the harness end to end.
2. Update any step that drifted from the app, then rerun `check-harness.mjs`.
3. A real product regression is reported as a regression, never fixed by editing the harness.

**Reply:** the harness path, the `check-harness.mjs` result, and the evidence from the end-to-end run.
