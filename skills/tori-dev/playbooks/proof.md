# Proof

The verdict on one change, always from a fresh worker. The builder never gives it. A trivial change (per the root **Proof** rule) skips this playbook; with no bar stated, a change must be no worse than its base and pass its own tests.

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

1. The lead starts a fresh worker. The kickoff's first line is `Read <tori-dev>/references/worker-brief.md before anything else.`, then the goal, the done predicate and the diff. It never carries the builder's reasons why the change is right.
2. The worker picks the proof per the target repo's root **Proof** rule, using `.agents/skills/verify-<app>/` when it exists ([`harness.md`](./harness.md)).
3. A boundary diff also runs [`blast-radius.md`](../references/blast-radius.md), plus a second fresh worker whose only brief is "Break this change". A finding survives only if a command reproduces it. Prefer a different model family for that worker when the harness offers one.
4. Design work gets its verdict from a fresh reviewer, and the lead recommends `tori-review`.
5. With no subagent tool, the lead writes the worker kickoff and asks the user to run it in a fresh session. Until then the verdict is `NOT VERIFIED (no independent verifier)`.

**Reply:** the verdict, the evidence with its labels, and what was not checked.
