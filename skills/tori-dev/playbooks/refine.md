# Refine

Structure changes; behavior does not.

1. Pin current behavior with an existing deterministic test, an equivalence script, or recorded output. Lint and typecheck are not a pin.
2. A real bug found on the way goes to [`fix.md`](./fix.md); new behavior goes to [`plan.md`](./plan.md). Ship the structure first.
3. Name the target structure (`Model the Domain`, `Redesign from First Principles`).
4. Remove before you reshape (`Subtract Before You Add`).
5. Rename in one commit per the repo's rename rule, and spot-check strings and prose for the old name. Moved code keeps its validation and error handling.
6. Prove equivalence against the pin.
7. Keep the change only if reader load dropped, per [`codebase-design.md`](../../tori-repo/references/codebase-design.md) §3; otherwise revert it.
8. A mistake seen twice becomes a type, lint rule or test (`Encode Lessons in Structure`).
9. Run [`proof.md`](./proof.md) before you reply, even with nothing to push. Push per `SKILL.md` §4 once it returns `VERIFIED`.

**Reply:** the structure changed, the pin, the equivalence proof, the reader-load delta, what was reverted, and the proof verdict.
