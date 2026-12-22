# Fix

Bugs, with no plan, however large.

1. Get one red command: it runs in seconds and fails on the user's exact symptom. Run it before forming a theory, and print only the lines that show the failure.
   - A `tori-review` finding already carries one: rerun it.
   - Otherwise prefer a test, then an HTTP or CLI call, a browser script, a replayed capture, or `git bisect run`.
   - For a flaky bug, loop or stress the trigger until it fails often enough to trust.
   - Ask the user only when no command can reach the failure, and list what you tried.
2. When the red output already names the cause, go to step 4.
3. Shrink the case: remove one input or step at a time while it stays red. Then trace the code and `git log`, and run [`forensics.md`](./forensics.md) when reading cannot isolate the cause, or [`research.md`](./research.md) when the trail ends inside a dependency. Revert any edit a refuted hypothesis motivated.
4. Grep every caller and fix the root cause once, in the shared code (`Fix Root Causes`). A guard that "might help" does not ship. Two failed fixes that share one assumption trigger `Attack the Premise`.
5. Prove it per the root **Proof** rule: the same command, red then green, plus a deterministic test when the fix is backend or contract logic. The test must cross the path the bug took. When no entry point allows that, say so and recommend a `tori-review` `architecture` review.
6. Run the gates once, commit with the confirmed cause in the message, then run [`proof.md`](./proof.md) with the red command in its kickoff, even with nothing to push. Push per `SKILL.md` §4 once it returns `VERIFIED`.

**Reply:** what broke, the root cause, the fix, the failing-then-passing output verbatim, and the proof verdict.
