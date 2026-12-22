# Perf

A one-off speedup tied to a measurement. Sustained improvement against a metric goes to [`achieve.md`](./achieve.md).

1. Take a baseline on the real surface and vet it with [`benchmark-checklist.md`](../references/benchmark-checklist.md).
2. Ground each hypothesis in the measured bottleneck (`Explain the Number`). When the profile does not name one, run [`forensics.md`](./forensics.md) first. When the limit sits in a library or platform, run [`research.md`](./research.md).
3. Try these in order, and stop once the target is met:
   1. Don't do it.
   2. Don't do it again.
   3. Do less.
   4. Do it later.
   5. Do it off the critical path.
   6. Do it concurrently.
   7. Do it cheaper.
4. Re-measure on the same surface. Revert anything inside the noise.
5. Run [`proof.md`](./proof.md) before you reply, even with nothing to push. Push per `SKILL.md` §4 once it returns `VERIFIED`.

**Reply:** the baseline, the after number, the delta, the path of the measurement artifact, and the proof verdict.
