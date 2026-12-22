# Prototype

A throwaway spike that settles one non-UI fork (behavior, timing, approach) by running it. UI options go through `<tori-design>/SKILL.md` (Wireframe mode).

The laziness and proof bars invert here: speed over polish, no tests, and nothing lands in production source.

1. Write the fork as one question with two or three candidate answers. When you do not know what a library or beta offers, run [`research.md`](./research.md) first.
2. Build the variants in a scratch folder outside production source, behind one switch (a flag, an env var, an argument).
3. Run each variant and record the observed output, labeled per [`proof.md`](./proof.md).
4. Recommend one variant with the evidence, name any part of the others worth grafting onto it, then hand the decision to [`plan.md`](./plan.md).

**Reply:** the variants, the observed evidence, the recommendation, the scratch path, and a plain statement that the spike is throwaway.
