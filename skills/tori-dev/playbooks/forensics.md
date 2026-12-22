# Forensics

Diagnose a failure or slowdown that reading the source cannot explain. The deliverable is a cited cause, never a fix. Probes are temporary and gone before the reply.

1. Name the evidence source:
   - **Live:** a process, request, job or command that still fails or stalls on demand.
   - **Captured:** an artifact already on disk: a CPU profile, heap snapshot, trace, core dump or log.
2. Write the symptom down as observed, with its exact output, before any theory.
3. List hypotheses, ranked by how much of the symptom each explains. For each, name the one observation that would confirm or kill it.
4. Gather those observations, cheapest first:
   - Live: add a temporary probe (a log line, counter, timer or breakpoint) where the hypothesis says state goes wrong, then rerun the same trigger. Start every temporary log with one unique tag such as `[DEBUG-a4f2]`, change one thing per probe, and print secrets as `<REDACTED>`.
   - Captured: open the artifact with the tools the runtime or repo already ships, and read the hot frames, retained paths or log lines around the failure before inferring anything.
5. Strike each refuted hypothesis and name what killed it. Two killed hypotheses that share one assumption trigger `Attack the Premise`.
6. Remove every probe: a search for the tag finds nothing, and `git status` shows no leftover edit.
7. When the trail ends inside a dependency or platform, run [`research.md`](./research.md) for a known issue. Then hand the cause on: a bug to [`fix.md`](./fix.md), a bottleneck to [`perf.md`](./perf.md).

**Reply:** the symptom, each hypothesis with the evidence that confirmed or killed it (labeled per [`proof.md`](./proof.md)), the cause cited by `file:line` and artifact path, and the playbook that takes it next.
