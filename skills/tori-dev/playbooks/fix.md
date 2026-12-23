# Fix

Bugs, with no plan, however large. You do the whole fix yourself. A script proves it, and a fresh worker joins only when step 5 says so.

1. Get one red command: it runs in seconds and fails on the user's exact symptom, printing only the lines that show the failure. In the call that opens the suspect code, also open its tests and run `git log --oneline -8 -- <file>`.
   - When that code already names the cause, go to step 3; step 4 supplies the red run.
   - Otherwise run the red command before forming a theory. A `tori-review` finding already carries one: rerun it.
   - Prefer a test, then an HTTP or CLI call, a browser script, a replayed capture, or `git bisect run`. A bug in how something renders needs a browser script.
   - For content that jumps, the red command is `node <tori-review>/scripts/measure.mjs <url> --matrix --slow --fail-on layout.control-moved,layout.cls,layout.late-shift`. Causes are in `<tori-design>/references/page-flows-and-archetypes.md` §3.
   - For a flaky bug, loop or stress the trigger until it fails often enough to trust.
   - Ask the user only when no command can reach the failure, and list what you tried.
2. Shrink the case: remove one input or step at a time while it stays red. Then trace the code and `git log`, and run [`forensics.md`](./forensics.md) when reading cannot isolate the cause, or [`research.md`](./research.md) when the trail ends inside a dependency. Revert any edit a refuted hypothesis motivated.
3. Grep every caller and fix the root cause once, in the shared code (`Fix Root Causes`). A guard that "might help" does not ship. Two failed fixes that share one assumption trigger `Attack the Premise`. Write the fix, its regression test and any changelog line in one turn:
   - The test crosses the path the bug took, and covers the reported case plus the nearest edge case. When no entry point allows that, say so and recommend a `tori-review` `architecture` review.
   - Its expected values come from the user's report or the contract, never from running the fixed code.
4. Prove, gate and commit in one call, so nothing unproven is committed:

   ```bash
   set -o pipefail; node <tori-dev>/scripts/prove.mjs --fix <each source file you changed> --expect "<text only this bug prints>" -- <red command> && <gates> 2>&1 | tail -15 && git add <files> && git commit -m "<confirmed cause>"
   ```

   - The red command names the one test or file, never the whole suite, because the script runs it twice. It works in this checkout, with no copy and no install.
   - `pipefail` keeps `tail` from hiding a failed gate.
   - `prove.mjs` runs the command without your fix, where it must fail with that text, then with it, where it must pass. Exit `0` is the verdict `VERIFIED`; on `2`, fix what it names.
   - It cannot separate the fix from a test in the same file, or from a bug in uncommitted work. There, run the red command before the edit and again after it.
5. Run [`proof.md`](./proof.md) with the red command in its kickoff only when one of these holds:
   - **Asked:** the user wants proof, a second opinion or an attempt to break it.
   - **Came back:** `git log` or the user shows an earlier fix for this bug, or a fix you had proven this session failed.
   - **Boundary:** the diff touches a wire format, stored data or its schema, auth or permissions, money, teardown or lifecycle order, or a public API another repo calls.
   - **Not provable:** step 4 gave no red-then-green on the real path, as with a flaky or live-only bug.
6. Push per `SKILL.md` §4 once the verdict is `VERIFIED`.

**Reply:** what broke, the root cause, the fix, the red-then-green output verbatim, and the verdict with who gave it: the script, or a fresh worker and which trigger called it.
