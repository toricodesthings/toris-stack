# Benchmark checklist

Vet every performance number before you report it or act on it. Answer each question with evidence from a run, not from reading the code. First write down the claim you expect to ship ("export is 30% faster at p50 on the 60k-row dataset"); the questions test that sentence.

1. **What limits it?** Name the limiter (a core, a lock, the disk, the network, the load generator) from a profile or system counters taken in a run you do not report, then map it to source. If the load generator saturates first, you measured the load generator.
2. **Are both sides tuned like production?** Release builds, production flags, the same versions and data, caches as warm as production sees them. A side on defaults means you compared configurations, not implementations.
3. **Is it under the physical ceiling?** Compare bytes per second with disk and network bandwidth, and the time saved with the time the changed piece took. Removing a piece that takes 10% of the run can make it at most about 11% faster. A result past a ceiling measured a cache, a no-op or a bug.
4. **Any silent errors?** Count failures and non-success responses, and check the outputs are correct, not only present. Rejections are fast; timeouts are slow.
5. **Does it hold across alternating runs?** Run each side at least 5 times, alternating A, B, A, B. Report the median and the range. A gap inside the run-to-run spread is no measurable difference.
6. **Does it matter end to end?** Measure the path a user waits on with realistic data and concurrency, and report the micro result as a share of it.
7. **Is only the work inside the timer?** Confirm the work ran inside the timed region: the rows were written, the bytes read, the result used. Lazy code and timeouts print numbers for work that never happened.

## Report

Lead with the verdict (faster, slower, no measurable difference, or inconclusive), then the number with its unit, run count, range and limiter. Call it inconclusive when you cannot name the limiter, a side ran untuned, or questions 4 and 7 went unchecked.
