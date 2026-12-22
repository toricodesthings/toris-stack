# Fix

Bugs, with no plan, however large.

1. Reproduce on the real surface. Ask the user only when the surface is unreachable, with the specific reason, after driving it as far as it goes.
2. Trace the code and `git log` for the change that caused it. List hypotheses, then bisect with runtime evidence; instrument when state is unclear, and run [`forensics.md`](./forensics.md) first when reading code cannot isolate it, or [`research.md`](./research.md) when the trail ends inside a dependency. Revert any edit a refuted hypothesis motivated. A guard that "might help" does not ship.
3. Grep every caller and fix the root cause once, in the shared code (`Fix Root Causes`).
4. Two failed fixes that share one assumption trigger `Attack the Premise`.
5. Prove it per the root **Proof** rule: before-and-after output on the same surface, plus a deterministic test when the fix is backend or contract logic.
6. Run the gates once, commit, then run [`proof.md`](./proof.md) before you reply, even with nothing to push. Push once it returns `VERIFIED`.

**Reply:** what broke, the root cause, the fix, the failing-then-passing output verbatim, and the proof verdict.
