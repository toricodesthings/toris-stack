# updates — plans in flight

One job: hold the implementation-ready plan for each upcoming release, one file per release: `X.Y.Z.md` (the target version). Write the plan here automatically, without being asked.

## Inputs

- Reference (every plan): `../_templates/update.md`, `../MANIFESTO.md`, the root `AGENTS.md`, and every area `AGENTS.md` the plan touches.
- Reference (user-visible features): the approved option under `../design/<subject>/final/`.

Do NOT load: `../archive/` unless the plan continues one; other plans in this folder.

## Process

1. If `X.Y.Z.md` exists, add to it: audits and follow-ups are dated sections under `## Notes`, never new files.
2. Otherwise copy `../_templates/update.md` to `X.Y.Z.md` and fill it.
3. Decisions made, no open questions: each step names files, symbols, the exact change and its test. Another agent must be able to build it cold.

## Outputs

- `X.Y.Z.md` here, `status: planned` → `in progress` while building.
- When shipped: `status: shipped YYYY-MM-DD`, then move it to `../archive/X.Y.Z/X.Y.Z.md`.

## Check

The user approves the plan before any code is written. Building passes the plan's own `## Check` commands.
