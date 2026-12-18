# Architecture principles

How to shape data, types and boundaries. These extend the target repo's root `AGENTS.md` Working rules; they never restate them.

### Model the Domain

Encode the real domain in a data structure instead of scattering it across conditionals.

- No implicit state machines: replace coupled booleans (`isLoading` plus `isError`), nullable payloads tied to a flag, and ad-hoc mutable phase variables with one explicit state and an explicit transition function or table, so illegal states and illegal transitions cannot happen.
- A typed object instead of loose parameters or repeated shape assumptions.
- A map, registry, lookup table or discriminated union instead of branches spread across files.
- A module organized around one body of domain knowledge, not around steps like load, validate, save.
- A queue, index, cache or tree where the access pattern calls for it.
- Skip it when the current shape is already clear, local and unlikely to grow.
- The sign you skipped it: a feature that grows an if/else chain by one more branch, or a second boolean that must stay in sync with the first.

### Type System Discipline

Pairs with the root **Comments** rule: the contract and types are the comment.

- Make illegal states unrepresentable: model variants as a sum type, not a bag of optional fields.
- Build a type up from the values you want instead of carving them out with checks.
- Brand primitives that mean different things (`UserId`, `OrderId`); validate once at creation.
- External data is untyped until a parse function at the boundary turns it into the model.
- Casts and assertion functions that bypass the compiler are latent crashes: prove the fact or treat the cast as a hazard.
- Make matching exhaustive so a new variant fails compilation where a case is missing.
- Derive types from the authoritative schema instead of hand-rolling a parallel one.
- The test: if you can write a comment explaining when a combination of fields is valid, the type is too loose.
- For TypeScript syntax and state-transition patterns, load `typescript-best-practices` (`references/patterns.md`).

### Boundary Discipline

Extends the root **Smallest change** rule's "keep validation": put validation in one place, at the boundary.

- At boundaries (CLI args, config, network, files, external APIs): validate, return errors, handle defensively.
- Inside the system: typed data, errors propagate, no re-validation.
- Across the boundary, expose domain concepts, never the transport, storage or framework types.
- Business logic lives in pure functions with no framework imports; the shell around them is thin.
- The test: is this data crossing a boundary right now? If not, the check is redundant.

### Make Operations Idempotent

Every state-changing operation converges to the right state however many times it runs and wherever it starts.

- Ask what happens if it runs twice in a row.
- Ask what happens if the previous run crashed at each possible point.
- Startup scans for existing state, cleans stale artifacts and adopts what is live.
- Cleanup compares by content, not by creation order.
- Locks detect a dead holder and recover.
- If any answer is "it depends on what was left behind", add a reconciliation step.

### Migrate Callers Then Delete Legacy APIs

When a new API is the right design, migrate every caller and delete the old one in the same wave.

- One wave is one plan step.
- The step commits per the repo's rename rule: one commit, unless a deployed database, another repo or stored data still reads the old shape.
- Inventory callers with a search, migrate them, then delete the old path; keep no adapter only because internal callers exist.
- Update tests to assert the new contract and delete tests that only pinned the old internals.
- A temporary adapter is the exception and gets a removal step in the same plan.

### Separate Before Serializing Shared State

When concurrent actors might share mutable state, first ask whether they need the same object at all.

- Name the shared target: a file both write, a branch both push, a key both update.
- Default: give each actor its own file, key, branch or folder, and merge only where results are read.
- Two workers writing their own field into one `state.json` is still shared mutation.
- Only when one shared target is a real invariant, serialize access structurally: a lock, a single writer, sequential phases, or compare-and-swap.
- Instructions and conventions are not concurrency control.
