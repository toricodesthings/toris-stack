# evals — routing and token checks for the skills

Checks that each skill routes correctly and what it costs in tokens, on Sonnet and Opus in Claude Code or Gemini in Antigravity, against `evals/baseline.json`.

## When to run

1. After a major change to a router or playbook, run `node evals/run.mjs --dry`: free, and lists only the cases whose skill changed.
2. Run `node evals/run.mjs`. It ends with a Markdown table and exits `0` clean, `1` stopped early, `2` regression.
3. On exit `2`, rerun just the flagged cases with `--case a,b`. One task can vary up to 2x between runs, so fix only what fails twice.
   - Risky fixes alone: `node evals/run.mjs --case task-fix-boundary,task-fix-boundary-trap`. The first prices a risky fix; the second plants two more bugs beside the reported one, to show whether a cheaper proof still finds them. Aim for 1.75x no skill or less; the table reports the multiple and never fails a run for it.
   - To see where tokens went, `node evals/run.mjs --split` reads the newest saved run and spends nothing.
   - A task with a `ceiling` in `suite.mjs` also fails when its tokens or cost pass that multiple of the same prompt without the plugin, whatever the baseline says.
4. Once the change is committed and accepted, save its numbers with `--save`. Never save to silence a regression.
5. If the table says the model changed since the baseline, the token ratios and new failures may come from the model. Rerun with `--all --plain --save` before judging a skill by them.

Skip it for wording fixes, scripts with their own tests, and anything outside `skills/`.

## Which harness runs

- The model name decides: `--models sonnet,opus` runs Claude Code, `--models gemini-4-neon-medium` runs Antigravity. `agy models` lists the other slugs. Codex and others need an entry in `harnesses.mjs` first.
- With no `--models`, an Antigravity agent tests Gemini and everyone else tests Sonnet and Opus.
- Antigravity needs `agy login` once, because the IDE's login is separate, or `GEMINI_API_KEY`.
- It reports no price, so its rows compare tokens, and `--budget` does not limit it. Its first run has no baseline, so it runs the whole suite.

## Where results go

Each run gets one folder per harness under `evals/results/`, which git ignores and no tested agent can see. Names start with the date, so they sort:

```text
evals/results/
  README.md                              history: date, harness, models, verdict
  2026-12-22_14-05-33_claude-code/
    summary.md                           read this first
    results.json                         the same numbers as data
    cases/sonnet.task-fix.skill/         trace.jsonl, reply.md, any transcripts
```

- Delete a folder to forget that run; the history is rebuilt from the folders on the next one.
- `evals/baseline.json` changes only with `--save`. Each row holds its date, harness, harness version and the exact model that ran (`ran`).
- The edited app copies stay in the system's temp folder, printed at the start.

## Where to go

| File | Holds |
| --- | --- |
| `suite.mjs` | The whole suite: pinned repos, route probes, tasks |
| `run.mjs` | The only script to run |
| `evals/lib/` | `harnesses.mjs` starts each agent, `trace.mjs` scores it, `split.mjs` shows where its tokens went, `results.mjs` writes the folders, `workspace.mjs` and `sandbox.mjs` keep it contained |
| `evals/baseline.json` | The last accepted result per case, harness and model, written only by `--save` |

## Rules

- Source repos are only read: `git archive` at a pinned commit, into a temp folder. Never point a case at a live checkout.
- A check must allow whatever the app's own `AGENTS.md` asks for, such as a changelog line, or it punishes the model that follows the rules.
- A new route probe costs seconds and a new task costs minutes, so add a task only for something no probe can show.
- Set `plain: false` on a task whose bare prompt asks for a different job, as a `you-get-me` draft does: without the skill the agent builds the fix, so that paid run compares nothing.
- Changing a pinned commit, prompt or check makes old rows incomparable: rerun that case with `--plain --save`.
- Tests for these files live in `tests/evals/lib/`.
