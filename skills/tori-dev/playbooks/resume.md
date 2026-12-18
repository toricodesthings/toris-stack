# Resume

Pick up work a prior agent or session left. The prior record is authoritative input: read it, do not redo it.

1. Find the record: a plan in `developer-docs/updates/` with `status: in progress`, a `developer-docs/trails/*-resume.md` or achieve trail, then `git log` and `git status` on the branch. Send a long transcript or trail to a worker and keep its summary (`Guard the Context Window`).
2. Rebuild the state: what landed (commits against the base), what is uncommitted, the open steps, and the decisions recorded as `Assumed: …`.
3. Name the resume point: the first step not done. Do not rerun finished steps or prior repros.
4. Check the inherited claims that the next step depends on against the real surface; a prior self-report is not proof.
5. Route the rest to its playbook (§2 of `tori-dev`), which owns the work from here. Delete a `*-resume.md` note once its work lands.

**Reply:** where the prior work stopped, what was inherited and what was redone (ideally nothing), the resume point, and the playbook it routes to.
