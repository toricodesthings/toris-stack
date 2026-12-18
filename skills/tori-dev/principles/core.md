# Core principles

How to choose what to build and how much of it. These extend the target repo's root `AGENTS.md` Working rules; they never restate them.

### Laziness Protocol

Extends the root **Smallest change** rule with what goes beyond it.

- Ask first whether the change needs to exist at all. Skip features, options and flexibility nobody asked for, and name what you skipped in one line.
- Prefer one line a reader gets at a glance. A one-liner that needs decoding is not short.
- Be lazy about the solution, never about the change: finish the callers, tests and fixtures the change breaks.
- Between options of equal size, take the one that is correct on edge cases.
- Put a repeated decision behind one source of truth and pass the result down as a plain value.
- Keep values in the form the platform already gives you; skip wrappers and type conversions nobody needs.
- When a task asks you to thread a new signal through types, schemas or pipelines, look for a more direct path first.
- The shortest diff wins only once you know everything it must touch.
- The test: if a maintainer would find the code tiring to keep, it is the wrong solution.

### Foundational Thinking

Structural decisions protect option value; code-level decisions protect simplicity.

- Get the data shape right before writing logic: define the core types, trace every access path, and pick structures that fit the dominant path.
- Make the structure DRY, not every line. Three similar statements beat a premature abstraction.
- Before two actors share state, ask what happens if the other one changes it at the same time. If the answer is not "nothing", isolate it.
- Scaffold first: anything that helps every later step (shared types, test setup, a check script) lands before the features.
- Each step lands a coherent abstraction or deepens one that exists, instead of spreading special cases across callers.
- Remove dead code before laying foundations.

### Redesign from First Principles

When a new requirement arrives, design as if it had been there from the start instead of bolting it on.

- Read every affected file and name the current design before changing it.
- Ask what you would build from scratch with this requirement, then plan the path from here to there.
- Carry the change through every reference: types, docs, examples, tests.
- Think through the whole redesign, then deliver it in units per `Sequence Verifiable Units`.
- Distinct from `Attack the Premise`, which questions a fact the current design assumes.

### Attack the Premise

When two fixes that share one premise have failed the same check, suspect the premise, not the fixes.

- Write the premise down: the one sentence every failed fix assumed.
- Test the premise directly before the next fix, with a rerunnable script per `Build the Lever`.
- If the evidence shows the same few actors or inputs hold the failure every run, find what assigns them that role; that is the next "why" per `Fix Root Causes`.
- Remove the asymmetry instead of compensating for it with a retry, a pool or a periodic rebalance.
- If the evidence is even, the premise is not the cause. Keep the evidence and look elsewhere.
- This applies to the request too: when the goal rests on a wrong premise, say so. "No" is an acceptable answer.

### Subtract Before You Add

Extends the root **Smallest change** rule: remove complexity first, then build.

- Sequence removal before construction, in its own commit when it stands alone.
- Cut to the minimum before you polish.
- Design for observed use, not speculative edge cases: no validators, parsers or guards beyond what the contract demands.
- A reference with no new content gets deleted, not left as a stub.
- Leave the design simpler behind the same or a smaller surface than you found it.

### Outcome-Oriented Execution

Aim at the verifiable end state, not at smooth intermediate states.

- Temporary compatibility code becomes long-lived debt; converge on the target shape.
- Intermediate breakage inside one plan step is fine when it is planned, scoped and reversible; every commit still leaves the gates passing.
- Declare up front where breakage is allowed.
- Keep fast checks running on the touched area while migrating, and run the full `## Check` at the end.
- Renames follow the repo's one-commit rename rule; see `Migrate Callers Then Delete Legacy APIs`.

### Exhaust the Design Space

When a one-way decision has no precedent in the codebase, compare 2 to 3 real shapes before building.

- Applies to new architecture with several viable approaches and to decisions that are costly to reverse.
- Skip it for established patterns, bug fixes, refactors with a clear target, and choices the constraints already settle.
- A second flavor of the first shape does not count as an option.
- Settle a runnable fork with `prototype`; compare the rest on paper with their tradeoffs.
- UI options use `../tori-design/SKILL.md` (Wireframe mode).

### Build the Lever

When the work is not trivial, build the tool that does it instead of doing it by hand.

- A codemod, generator or script does the work the same way every time and reruns for free.
- The tool is one artifact a reviewer can read and rerun, which turns "trust me" into "run this".
- Do the first unit by hand to learn the recipe, then build the tool and prove it by diffing its output against that unit.
- A deterministic script beats fanning work out to workers that hand-apply it.
- Citing this principle with no script, codemod or generator in the diff means you did not apply it.
- Build the smallest script that does or proves the job, never a framework.
