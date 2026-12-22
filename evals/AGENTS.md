# evals — routing and token checks for the skills

Checks that each skill routes correctly and what it costs in tokens, on Sonnet and Opus, against `evals/baseline.json`.

## When to run

1. After a major change to a router or playbook, run `node evals/run.mjs --dry`: free, and lists only the cases whose skill changed.
2. Run `node evals/run.mjs`. It ends with a Markdown table and exits `0` clean, `1` stopped early, `2` regression.
3. On exit `2`, rerun just the flagged cases with `--case a,b`. One task can vary up to 2x between runs, so fix only what fails twice.
4. Once the change is committed and accepted, save its numbers with `--save`. Never save to silence a regression.

Skip it for wording fixes, scripts with their own tests, and anything outside `skills/`.

## Where to go

| File | Holds |
| --- | --- |
| `suite.mjs` | The default suite: pinned repos, route probes, tasks |
| `cases.mjs`, `evals/fixtures/roomly/` | Extra playbook checks on a small test app, run only by `--case` |
| `run.mjs`, `trace.mjs`, `workspace.mjs`, `sandbox.mjs` | Runner, numbers and verdicts, throwaway copies, `bwrap` |
| `evals/baseline.json` | The last accepted result per case and model, written only by `--save` |

## Rules

- Source repos are only read: `git archive` at a pinned commit, into a temp folder. Never point a case at a live checkout.
- A new route probe costs seconds and a new task costs minutes, so add a task only for something no probe can show.
- Changing a pinned commit, prompt or check makes old rows incomparable: rerun that case with `--plain --save`.
- Tests for `trace.mjs` live in `tests/evals/`.
