# Verification principles

How to know the work is done and the numbers are real. These extend the target repo's root `AGENTS.md` Working rules; they never restate them.

## Prove It Works

Extends the root **Proof** rule with what counts as proof.

- Check the real thing directly: the running process, the stored value, the rendered screen, the command's exit code.
- The real surface is where a user or caller meets the change: the CLI run, the HTTP response, the page in a browser, the file on disk.
- "It compiles", lint and typecheck never count as proof of behavior; they are gates.
- Self-reports, file timestamps and cached screenshots are proxies; read the source of truth instead.
- When a check fails, suspect the observation method before the system.
- The strongest proof is a deterministic script that reruns the comparison (`prove.mjs` for a bug fix); keep its output where a reviewer can rerun it.

## Fix Root Causes

Trace every bug to its cause and fix it there.

- A workaround that needs a paragraph of comment to justify it means the code is wrong.
- When state is unclear, instrument and read the real values instead of guessing.
- A failure that appears only after a restart points at stale persistent state first: config, caches, lock files, serialized state.

## Sequence Verifiable Units

Order work as small units that each end in a check, and start the next only when the current one passes.

- Each unit is a bracket: known-good state, one change, run the check, commit.
- Commit in the order that tells the story: the subtraction before the reshape, the baseline before the change, the scaffold before the feature.
- Each commit passes the tests it touches; the full gates run once, after the last edit.

## Explain the Number

A measured number is a claim; before you report or act on it, find what limits it and rule out that it measured something else.

- Ask "why not double?" and name the limiter (a core, a lock, the disk, the network, the load generator) from a profile or counters, not from reading code.
- Run the full procedure in `../references/benchmark-checklist.md` for any performance number.
- A number with no run count, no spread or no named limiter is a guess.
