# Plan

New work only. A bug never gets a plan: it goes to [`fix.md`](./fix.md).

1. Run [`investigate.md`](./investigate.md) on the area the work touches.
2. Settle forks:
   - A fork you can run (behavior, timing, approach): settle it with [`prototype.md`](./prototype.md).
   - A fork that rests on an outside fact: settle it with [`research.md`](./research.md).
   - A one-way door: compare 2 to 3 real shapes (`Exhaust the Design Space`). New UI screens, flows and feel forks go through `<tori-design>/SKILL.md` (Wireframe mode).
3. Sketch the shapes as code before any step: the types, function signatures and module boundaries the work adds or changes (`Foundational Thinking`, `Type System Discipline`). The sketch goes in the plan.
4. Write `developer-docs/updates/X.Y.Z.md` per the repo's `developer-docs/updates/AGENTS.md`. Each step names:
   - its files, symbols and exact change. For an approved option under `developer-docs/design/`, the first UI step is `wireframe:move`, and later steps list only what is written after it;
   - its routes, from the table in [`implement.md`](./implement.md) step 1, such as `Routes: UI, TypeScript`, because the session that builds it may be told only the version;
   - its proof per the root **Proof** rule;
   - its throughput: blocking first steps, independent workstreams, and shared state per `Separate Before Serializing Shared State`. A dimension that does not apply says `n/a: <reason>`.
5. Record every ambiguous choice as `Assumed: …` under `## Decisions`, so the plan holds no open questions.
6. When the request already said to build it, go on with [`implement.md`](./implement.md). Otherwise hand back and stop: plan approval is the only gate, and one yes covers the whole build.

**Reply:** the plan path, its steps in one line each, and what stays unproven until the build.
