# Implement

Input: an approved plan (follow its repo's `developer-docs/updates/AGENTS.md` Building section; this file does not restate it), or a small change whose shape is already known.

1. Trace the subsystem and name the data shapes and the organizing structure before writing logic (`Foundational Thinking`, `Model the Domain`, `Type System Discipline`). Writing `.ts` or `.tsx` loads `typescript-best-practices` first.
2. Build and check one unit at a time (`Sequence Verifiable Units`), and commit each unit as it lands. With a plan, tick its box as each step lands.
3. When a unit improves a shared primitive, port the improvement to every consumer in the same step.
4. UI work reads `../tori-design/SKILL.md` (pass `<tori-design>` to UI workers; follow its Mode & Scope Gate and never wireframe for fixes or tweaks).
5. Record each open choice as `Assumed: …` under the plan's `## Notes`. Never ask (`Never Block on the Human`).
6. Run [`proof.md`](./proof.md). Push after it returns `VERIFIED`, then recommend `tori-review` before calling the work shipped.

**Reply:** what was built, the choices made and why, the assumptions recorded, and the proof verdict.
