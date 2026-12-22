# Code Checklist

What a `code` review checks. Comments and suppressions live in `comments`, implicit state machines in `state`, UI polish in `design`, and repo conventions in `repo`; do not repeat them here.

## Diff types

Classify the diff first. A category that does not apply reports `n/a`, never pass.

| Type | The diff touches |
| --- | --- |
| `docs-only` | prose and nothing that runs |
| `config/infra` | build, CI, deploy or tool config |
| `application` | source code with no boundary below |
| `boundary` | a wire format, database schema or stored data, auth or permissions, money, teardown or lifecycle order, or a public API another repo calls |

A `boundary` diff also runs [`blast-radius.md`](./blast-radius.md); every risk needs certainty rung 4 or 5.

## Pass 1 defect classes

1. **Data and boundary safety:** validation at every trust boundary, auth and permission checks, injection (SQL, shell, template), backward compatibility of stored data and wire formats.
2. **Concurrency, lifecycle and idempotency:** races, teardown and cleanup order, retry and double-submit safety, stale async writes.
3. **Error paths and silent failures:** swallowed errors, partial writes, missing cleanup on failure, wrong exit or status codes.
4. **Completeness and simplification:** missing callers, migrations, edge cases or behavioral tests, next to abstractions nobody asked for and indirection that does nothing.

## Adversarial brief

> Break this change. Commit nothing and edit no tracked file; keep repro scripts under `review/`, uncommitted, so the fix can rerun them. Prove each finding with a run against the real code: a failing test, a repro script, or command output that shows the wrong behavior. For each finding, report a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run, including style, naming, structure, and risks that need a future change to matter. No findings is a valid result.

Adapted from `pstack` (`interrogate`, `blast-radius`; `../../tori-agents-writing/PSTACK-LICENSE`) and `gstack` (`/review` diff types and Pass 1 classes), both MIT.
