# Proof

The verdict on one change from a fresh worker, never from the builder. A bug fix comes here only when [`fix.md`](./fix.md) step 5 sends it; otherwise that playbook says who gives its verdict. A speedup comes here only on a trigger in [`perf.md`](./perf.md) step 6. A trivial change (per the root **Proof** rule) skips this playbook; with no bar stated, a change must be no worse than its base and pass its own tests.

## Verdicts

- `VERIFIED`: the done predicate holds on the real surface, with evidence.
- `NOT VERIFIED`: the predicate fails, or no independent verifier ran.
- `INCONCLUSIVE`: the evidence cannot tell.

Only `VERIFIED` passes. A check run on the wrong surface also fails.

## Evidence labels

- `measured`: real output from a command or the running surface, pasted.
- `inferred`: follows from measured facts and cited `file:line`, not observed directly.
- `guess`: neither. Say so.

## Steps

1. The lead starts a fresh worker; the user asked for it by running `tori-dev`. The kickoff's first line is `Read <tori-dev>/references/worker-brief.md before anything else.`, naming this file too, and `<tori-review>/playbooks/qa.md` when the change is user-visible, `<tori-review>/playbooks/design.md` with `<tori-review>/references/design-rubric.md` when it changes how something looks, or `<tori-review>/references/blast-radius.md` for a boundary diff. Then give the goal, the done predicate, the diff as a commit, and the commands that run the touched tests and the app. It never carries the builder's reasons why the change is right, and never rules out a check because the builder ran it. Until the worker reports, the lead edits nothing in that checkout: the gates would run on a moving tree.
2. The worker picks the proof per the target repo's root **Proof** rule, using `.agents/skills/verify-<app>/` when it exists ([`harness.md`](./harness.md)). It spends its effort on the done predicate: the repro fails on the base and passes on the change, then the nearest edge cases and callers. When the lead's `prove.mjs` output already shows a bug fix red then green, do not repeat it. The lead already ran the full gates, so run only the touched tests, inside the limits in `worker-brief.md`. Compiling, lint and mocked unit tests never sign off a user-visible change: for any UI, API, worker or CLI change, the worker runs `<tori-review>/playbooks/qa.md` in **Scoped sign-off** mode and attaches its live output.
3. A boundary diff also runs `<tori-review>/references/blast-radius.md`, plus a second fresh worker given the adversarial brief in `<tori-review>/references/code-checklist.md`, from a different model family when the harness offers one. For a bug fix, the first worker does this job too, so name the checklist in its kickoff and start no second one. A finding survives only if a command reproduces it.
4. Design work gets its verdict from a fresh reviewer, and the lead recommends `tori-review` (`design`, and full `qa` for substantial UI or a deep pre-ship pass).
5. On findings or `NOT VERIFIED`, the lead fixes each finding itself, each in its own commit; no worker is started to fix. A finding closes when the check that found it (command, script, measurement or screenshot) runs exactly as the reviewer gave it, fails before the fix and passes after it; the rest of the verdict stands. Once every finding is closed or dismissed that way, the verdict is `VERIFIED`, and the reply says the lead reran the checks. After two rounds that both came back `NOT VERIFIED`, stop and give the user the open risk.
   - The lead never waves a finding away. It is dismissed only by real output that disproves it, or by the approved plan line or declared deviation that allows it, and the reply lists every dismissed finding with that evidence (under the plan's Build review too). Anything else stays open, and the verdict stays `NOT VERIFIED`. The one exception is a bug the base already had that the goal does not cover: report it unfixed, and the verdict stands without it.
   - Start another reviewer only when a fix meets a trigger in [`fix.md`](./fix.md) step 5 and changes code the first reviewer never saw, and give it that fix alone.
6. With no subagent tool, the lead writes the worker kickoff and asks the user to run it in a fresh session. Until then the verdict is `NOT VERIFIED (no independent verifier)`.

**Reply:** the verdict and who gave it, the evidence with its labels, each finding as fixed, dismissed (with its evidence) or open, and what was not checked.
