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

These are the house choices, in any TypeScript framework. When the repo's own lint or `AGENTS.md` disagrees, the repo wins.

- **State:** model variants as a union with a `kind` literal, never an optional-field bag or coupled booleans. A multi-phase lifecycle is one state union plus a pure `transition(state, event): State`, and a reply to an older request never overwrites newer state.
- **Exhaustiveness:** put `const _exhaustive: never = x;` inline in the default arm. Lint: `typescript/switch-exhaustiveness-check`.
- **Brands:** `string & { readonly __brand: "X" }` for primitives that must not be mixed up. The brand comes from a verifying guard (`input is AgentId`), never from `as`.
- **Strength:** build the shape so the illegal value cannot be written (`[T, ...T[]]`, `[T, T][]`, `start` plus `durationMs`). Keep `T[]` while every operation on it is total; strengthen only where the loose type forces `!`, a cast or a "should never happen" throw.
- **Boundaries:** external data is `unknown` until the repo's own schema library parses it, once, where it enters. Infer the type from the schema (`z.infer`), and add no schema dependency for one guard. Lint: `typescript/no-explicit-any`.
- **Casts:** no `as` before validation; use `satisfies` to check a literal. Lint: `typescript/consistent-type-assertions`.
- **Guards:** narrow by discriminant first. A guard named `isX` or `hasX` checks everything it claims.
- **Derived types:** derive from the schema, the generated types or an existing signature before declaring an interface.
- **Arguments:** pass one object, not positional arguments, except on hot paths (per-frame render, tokenizers, parsers).
- **Logs:** a structured logger, never `console.log` in shipped code, with enough context to debug from an id. Lint: `eslint/no-console`.

The exact shapes to copy: [`references/patterns.md`](./references/patterns.md).
