---
name: typescript-best-practices
description: >-
  TypeScript type and state modeling rules with code examples. Use when reading,
  writing or reviewing any .ts or .tsx file: discriminated unions, explicit
  state transitions, exhaustive switches, branded types, `unknown` over `any`,
  schema-derived types, and no `as` casts.
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# TypeScript best practices

These rules hold in any TypeScript framework. When the repo's own lint or `AGENTS.md` disagrees, the repo wins. The reasons behind them are `Type System Discipline` and `Model the Domain` in [`architecture.md`](../tori-dev/principles/architecture.md).

| Rule | Summary |
| --- | --- |
| Discriminated unions | Model variants with a `kind` literal discriminant so impossible states cannot be represented. No optional-field bags. |
| Explicit state transitions | A multi-phase lifecycle is one state union plus a pure `transition(state, event): State`. Scattered `isLoading` / `hasError` flags and unguarded async writes are an implicit state machine. |
| Branded types | Brand primitives with `& { readonly __brand: "X" }` so they cannot be mixed up. A brand comes from a verifying type guard (`input is AgentId`), never from `as`. |
| Constructive modeling | Build the shape so the illegal value cannot be constructed: `[T, ...T[]]` for non-empty, `[T, T][]` for even length, `start` plus `duration` for a range. |
| Simplest total type | Keep `T[]` while every operation on it stays total. Strengthen to `NonEmpty<T>` only where the loose type forces `!`, a cast, or a "should never happen" throw. |
| `unknown` over `any` | External data is `unknown`. Lint: `typescript/no-explicit-any`. |
| Schemas before guards | Before hand-writing a property-by-property guard, use the repo's runtime schema library and infer the type from it (`z.infer`). |
| No `as` casts | Every `as` is a runtime crash waiting. Cast only after validation. Lint: `typescript/consistent-type-assertions`. |
| Narrowing hierarchy | Discriminant switch > `in` operator > `typeof`/`instanceof` > user-defined type guard > `as`. |
| Type guards | A guard verifies its claim; a lying guard hides the bug behind a safe name. Name them `isX` or `hasX`. |
| Exhaustiveness | Inline `const _exhaustive: never = x;` in default arms so a new variant fails compilation. Lint: `typescript/switch-exhaustiveness-check`. |
| `satisfies` over `as` | Validates the value without widening literal types. |
| Boundary validation | Parse where data crosses in, into a named domain type, then trust types inside. |
| Schema-derived types | Reach for `Pick`/`Omit`/`Parameters`/`ReturnType`/`Awaited`/`typeof` before declaring a new interface. |
| Object args | Pass objects, not positional args, so argument order is self-documenting. Skip on hot paths (per-frame render, tokenizers, parsers). |
| Structured telemetry | Prefer structured logger diagnostics with enough context to debug from an id. No `console.log` in shipped code. Lint: `eslint/no-console`. |

Examples for every rule: [`references/patterns.md`](./references/patterns.md).

---

*Adapted from Lauren Tan's `typescript-best-practices` (`cursor/plugins` `pstack`, MIT; see [`PSTACK-LICENSE`](../tori-agents-writing/PSTACK-LICENSE)).*
