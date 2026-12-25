# Perf

A one-off speedup tied to a measurement. Sustained improvement against a metric goes to [`achieve.md`](./achieve.md).

1. Take a baseline on the real surface, sized and vetted with [`benchmark-checklist.md`](../references/benchmark-checklist.md).
2. Ground each hypothesis in the measured bottleneck (`Explain the Number`). When the profile does not name one, run [`forensics.md`](./forensics.md) first. When the limit sits in a library or platform, run [`research.md`](./research.md). For dropped frames or stutter, read [`frame-drops.md`](../references/frame-drops.md).
3. Prefer removing the work, then doing it once, less, later or off the critical path, before making it concurrent or cheaper. On a landing page, what the visitor sees is not work to remove: keep its look and motion, and follow [`landing-pages.md`](../../tori-design/references/landing-pages.md). Stop once the target is met.
4. Re-measure on the same surface. Revert anything inside the noise.
5. Give the verdict from those same runs: `VERIFIED` when the gain clears the noise, the output is unchanged (checklist question 4) and the gates pass. Nobody measures it again.
6. Run [`proof.md`](./proof.md) only when the user asks for it, or the change is a boundary diff ([`fix.md`](./fix.md) step 5 lists them) or adds caching, concurrency or shared state. Its worker checks correctness and takes your numbers as given.
7. Push per `SKILL.md` §4 once the verdict is `VERIFIED`.

**Reply:** the baseline, the after number, the delta, the run count, the path of the measurement artifact, and the verdict with who gave it.
