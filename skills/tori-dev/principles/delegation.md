# Delegation principles

How to spend context and keep the run moving. These extend the target repo's root `AGENTS.md` Working rules; they never restate them.

## Guard the Context Window

The lead's context is finite for the whole session; every token in it should earn its cost.

- Send large payloads (long logs, screenshots, wide sweeps) to a worker and take back a summary with paths.
- Keep content every run needs inline in the playbook, not in a file that costs an extra read.
- Size each unit so its diff and its check fit in one worker's context.
- Pass file pointers to workers, never pasted file contents.
- When the lead's context fills, finish the current unit and commit before starting another.

## Never Block on the Human

After the plan is approved, or once a bug is reproduced, the run decides and keeps going. Where it must stop is in `tori-dev` §4 Autonomy.

- Make each open choice, record it as `Assumed: …` under the plan's `## Notes` (or in the reply for a fix), and say why.
- Proceed, then present: do the work and show the result instead of asking whether to do it.
- Refinements come after the build, from the user's review of the result.
- Product direction comes from the human; execution does not wait on them.
