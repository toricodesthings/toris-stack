# Verification principles

How to know the work is done and the numbers are real. These extend the target repo's root `AGENTS.md` Working rules; they never restate them.

### Prove It Works

Extends the root **Proof** rule with what counts as proof.

- Check the real thing directly: the running process, the stored value, the rendered screen, the command's exit code.
- The real surface is where a user or caller meets the change: the CLI run, the HTTP response, the page in a browser, the file on disk.
- "It compiles", lint and typecheck never count as proof of behavior; they are gates.
- Self-reports, file timestamps and cached screenshots are proxies; read the source of truth instead.
- When a check fails, suspect the observation method before the system.
- The strongest proof is a deterministic script that reruns the comparison; keep its output where a reviewer can rerun it.
- The verdict on a change comes from `proof`, never from the builder.

### Fix Root Causes

Trace every bug to its cause and fix it there.

- Reproduce first, then ask "why" until the answer is a cause, not a symptom.
- A guard that silences the crash is a symptom fix; it does not ship.
- A workaround that needs a paragraph of comment to justify it means the code is wrong.
- Grep for the same pattern and fix every instance, once, in the shared code.
- When state is unclear, instrument and read the real values instead of guessing.
- A failure that appears only after a restart points at stale persistent state first: config, caches, lock files, serialized state.

### Sequence Verifiable Units

Order work as small units that each end in a check, and start the next only when the current one passes.

- A break caught at the unit that caused it is cheap to find; a break found after a batch is buried.
- Each unit is a bracket: known-good state, one change, run the check, commit.
- When a script does the edits, the per-unit check is nearly free; run it anyway.
- Commit in the order that tells the story: the subtraction before the reshape, the baseline before the change, the scaffold before the feature.
- Each commit leaves the gates passing on its own.

### Explain the Number

A measured number is a claim; before you report or act on it, find what limits it and rule out that it measured something else.

- Ask "why not double?" and name the limiter (a core, a lock, the disk, the network, the load generator) from a profile or counters, not from reading code.
- List what else the number could be measuring (errors, skipped or cached work, an untuned side, noise) and rule each out with evidence.
- Keep the run count, the spread and the limiter next to the number.
- Run the full procedure in `../references/benchmark-checklist.md` for any performance number.
- A number with no run count, no spread or no named limiter is a guess.
