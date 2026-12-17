# Investigate

Read-only: explain how code works and why its history made it so. Zero edits.

1. Start from the repo's own maps when present: `developer-docs/map/` and `graphify-out/`.
2. Trace the code from the entry point the question names to where the answer lives. Cite real `file:line` for every claim.
3. For "why is it like this", read `git log` and `git blame` on the lines in question and quote the commit that made the choice.
4. When the question rests on a wrong premise, say so and show the evidence (`Attack the Premise`).
5. Write the output in this shape:
   - **Overview**: two or three sentences.
   - **Key Contracts**: the types, schemas and invariants a change must respect.
   - **How It Works**: the path through the code, in order.
   - **Where Things Live**: a `path | role` table.
   - **Gotchas**: traps where the code misleads.
   - For a decision instead: a tradeoffs table with one row per option.
6. For an "are we sure?" question, end with a real judgment and the evidence behind it, labeled per [`proof.md`](./proof.md).

**Reply:** the output above, plus a plain judgment when the user asked whether something is safe or right.
