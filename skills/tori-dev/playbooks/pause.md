# Pause

A clean stop that a cold agent can resume. Explicit only: on "keep going", "don't stop" or "going to bed, keep going", do not pause.

1. Stop at a safe boundary: finish the current unit or back out of it, start nothing new, and stop any worker you started.
2. Take no irreversible step to pause: no push you would not otherwise make.
3. Commit every finished unit, one concern each, so every commit leaves the gates passing. Work that cannot reach green stays uncommitted; never discard it.
4. Write the resume point where the next agent looks first:
   - With a plan: tick its boxes, keep `status: in progress`, and add a dated `### YYYY-MM-DD — Paused` section under `## Notes`.
   - Without one: write `developer-docs/trails/<YYYY-MM-DD>-<slug>-resume.md`.
   - Either way: the goal and done predicate, what is verified (with its labels per [`proof.md`](./proof.md)), the uncommitted files and why, the next step, and the gotchas found. An `achieve` run points at its trail instead of copying it.

**Reply:** where the work stopped, the commits made, what is uncommitted and why, the resume-point path, and the first action on resume. This is a pause, not a final report.
