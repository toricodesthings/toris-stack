# Architecture

Find the places where a shallow module could become a deep one, and rank them. Edit zero tracked files and propose no interfaces yet.

Read [`codebase-design.md`](../../tori-repo/references/codebase-design.md) first and use its terms exactly. Name modules with the words in the repo's `## Terms`.

## 1. Scope

Use the module, folder or upcoming change the kickoff names. With none, find the hot spots, because reshaping code nobody touches never pays back:

```sh
git log --since='6 months ago' --name-only --format= | grep . | sort | uniq -c | sort -rn | head -40
```

Skip lockfiles, generated files and paths that no longer exist. Read the `AGENTS.md` files down to each hot spot. Do not raise a shape that a `Gotchas` line or `## Rejected` in `developer-docs/architecture.md` already explains, unless the friction now outweighs that reason.

## 2. Walk the Code

Follow two or three real questions through each hot spot and note the friction:

- One idea takes many small files to understand.
- An interface is nearly as complex as what it hides.
- Helpers were extracted for tests, but the bugs live in how they are called.
- Modules know each other's internals, or always change in the same commit.
- Code is untested, or hard to test through its public entry point.

Run the Deletion Test on every suspect. Keep a candidate only with evidence: its change count, the files you opened to answer one question, and the callers affected.

## 3. Write the Report

Write Markdown, in one of two places:

- **The target is a plan in `developer-docs/updates/`:** a `### YYYY-MM-DD — Architecture review` section under that plan's `## Notes`.
- **Anything else:** `developer-docs/architecture.md`. Replace the last report, date the new one, and keep the `## Rejected` list.

With no `developer-docs/`, put the report in the reply. Its parts, in order:

1. **Verdict:** `Healthy`, `Worth deepening`, or `Costly to change`. When every candidate is `Speculative`, the verdict is `Healthy`.
2. **Hot spots:** `Path | Changes | Note`.
3. **Candidates**, strongest first, at most five. For each: strength (`Strong`, `Worth exploring`, `Speculative`), files, problem, solution, evidence, dependency category (`codebase-design.md` §6), the tests that get simpler, and a small before-and-after Mermaid diagram.
4. **Top recommendation:** one candidate and why it comes first.
5. **Not checked**
6. **Rejected:** `Candidate | Reason | Date`, carried over from the last report (`architecture.md` only).

Return the path, the verdict and the top recommendation.

---

*Adapted from Matt Pocock's `improve-codebase-architecture` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](../../tori-agents-writing/POCOCK-LICENSE)).*
