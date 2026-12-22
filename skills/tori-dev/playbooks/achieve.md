# Achieve

A predicate-driven loop for when the path is unknown and the goal needs refining again and again.

1. Frame a falsifiable predicate and a minimum number of units, so an early lucky win cannot end the run. When the goal is unclear, write the likeliest one as `Assumed: …` and go on; suggest `you-get-me` only when nothing points at a goal.
2. Build the measurement harness first. Prove it tells a bad case from a good one, vet any number with [`benchmark-checklist.md`](../references/benchmark-checklist.md), then freeze it (median of N runs).
3. Start the trail: `node <tori-dev>/scripts/trail.mjs init developer-docs/trails/<YYYY-MM-DD>-<slug>.tsv`. It refuses a path git would track.
4. For each unit:
   1. State a hypothesis grounded in a named mechanism.
   2. Make the smallest change that tests it.
   3. Measure with the frozen harness.
   4. Keep it (commit) or revert it.
   5. Record it with `trail.mjs append <trail> --decision kept` or `--decision reverted`, plus the other fields.
   - Parallel hypotheses each get their own git worktree, removed at the end of the run.
   - Side-blockers (flaky tests, broken scripts) are fixed in their own commits.
5. After two failed units that share one assumption, run `Attack the Premise`. A plateau is not a stop: change the approach.
6. Stop when the predicate is met or a dead end is proven. Never stop by relaxing the predicate.
7. Run [`proof.md`](./proof.md), append the `verified` row, run `trail.mjs check <trail> --done --min-units <n>`, then push per `SKILL.md` §4.

**Reply:** the predicate, the units run (kept and reverted), the final state, the trail path, the proof verdict, and the best next idea.
