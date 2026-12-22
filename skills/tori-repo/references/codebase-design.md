# Codebase Design — Deep Modules, Seams & Testability

Load this reference when designing, splitting, or deepening modules, interfaces, seams, or adapters under conventions 11 and 12. Examples below use TypeScript for illustration; the rules apply identically in Rust, Python, Go, and JS/TS.

## Contents

1. Glossary
2. Deep vs Shallow Modules
3. Principles
4. Designing for Testability
5. Relationships & Rejected Framings
6. Deepening an Existing Module

---

## 1. Glossary

- **Module:** any unit with a public interface and a private implementation, at any scale: a UI primitive, shared component, domain service, package, or feature slice.
- **Interface:** the narrow surface callers depend on: exported functions, types, props, error contracts, and invariants.
- **Implementation:** the private helpers, state, and mechanics hidden behind the interface.
- **Depth:** the ratio of capability hidden in the implementation to the surface area exposed in the interface.
- **Seam:** an explicit substitution point where an external dependency can be swapped (for example, a port/adapter between production I/O and a test double). _Avoid_: bare `"boundary"` for adapter slots (keep `"trust boundary"` for security and `"import boundary"` for lint).
- **Adapter:** a concrete implementation plugged into a seam (such as a Postgres repository vs an in-memory store).
- **Payoff:** how much downstream complexity disappears when a module absorbs a tricky concern once.
- **Locality:** keeping code that changes together in the same module, so edits stay contained instead of rippling across folders.

---

## 2. Deep vs Shallow Modules

A **deep module** exposes a small, stable interface while hiding substantial complexity inside private single-job helpers. A **shallow module** exposes almost as much surface as it hides: callers must still understand its internals or chain several pass-through calls to get work done.

```
Deep module                         Shallow module
┌────────────────┐                  ┌──────────────────────────────────┐
│ narrow public  │                  │ wide pass-through interface      │
│   interface    │                  ├──────────────────────────────────┤
├────────────────┤                  │ thin wrapper / forwarding calls  │
│ private        │                  └──────────────────────────────────┘
│ single-job     │
│ helpers        │
│ & invariants   │
└────────────────┘
  narrow public interface + private single-job helpers
  (deep at the seam; small functions inside — convention 12 enforces limits)
```

Before exporting a new interface, answer three questions:

1. **What can callers stop knowing?** If callers still pass five flags or call three methods in a secret order, pull that coordination inside the module.
2. **What is the smallest honest contract?** Export only the entry points and types callers need. Hide internal helpers in unexported sibling files or an `internal/` subfolder, never re-export everything through a giant barrel `index.ts`.
3. **Where does the module live?** Shared code moves up to `packages/` or the area's `lib/` (convention 11). Keep single-feature internals local to that feature.

---

## 3. Principles

- **Depth is a property of the interface, not file size.** Splitting a complex function (`complexity > 10`) into private single-job helpers inside the same module preserves depth; leaking each helper as a public export or single-caller micro-file destroys it.
- **The Deletion Test:** ask what happens if you delete the module and inline it into its callers. UI primitives (`Button`, `Dialog`, convention 11) pass because deleting them scatters focus rings, motion, tokens, and accessibility across every caller. Pass-through wrappers that only rename arguments or forward one call fail, delete them.
- **The interface is the test surface.** Write tests in `<area>/tests/` (convention 7) that exercise a deep module through its public entry point. When tests mirror every private helper file, refactoring internals breaks tests even though behavior never changed.
- **Two tests that prove nothing:** one that recomputes the expected value the way the code does (take it from a worked example or the spec), and one whose fake returns something the real dependency never would (copy a recorded response or the dependency's types).
- **One adapter is a hypothetical seam; two adapters is a real seam.** Do not invent an interface + factory + dependency-injection layer for a dependency that has only one real implementation. Introduce a seam only when two real adapters exist (typically production external I/O and a fast, deterministic test double).
- **Minimize reader load** (the companion to the Deletion Test and 1-adapter rule):
  - **Two axes of reader load:** trace layers between a reader's question and its answer, and hidden or mutable state held in the reader's head.
  - **Shrink state scope:** prefer `return values -> locals -> fields -> module state -> globals`, and derive values on read instead of syncing parallel state.
  - **Single-boundary invariants:** enforce and name an invariant once at the module boundary instead of repeating guards in every consumer.
  - **30-second trace test:** a cold reader should answer *"where does X come from?"* and *"what can change X?"* in under 30 seconds; when they cannot, inline forwarding layers or shrink mutable state.

---

## 4. Designing for Testability

**Simplest wins:** use well-maintained libraries and platform APIs directly when they reduce code you have to maintain. Do not wrap a pure library or deterministic local utility behind a custom adapter just in case you swap it later.

Accept a dependency through a seam only when calling it directly makes tests slow, flaky, or coupled to external state:

```ts
// Illustrative TS: inject only the external seam (two real adapters: HTTP + in-memory fake)
export type Clock = () => Date;
export interface BillingGateway {
  charge(accountId: string, cents: number): Promise<ChargeResult>;
}
export function renewSubscription(
  accountId: string,
  deps: { billing: BillingGateway; now?: Clock },
): Promise<RenewalOutcome> { /* private single-job helpers inside module */ }
```

- Keep tests in `<area>/tests/` crossing public entry points (convention 7).
- Prefer pure core helpers (input → output) called by a thin imperative shell at the edge, so most logic needs no seam at all.

---

## 5. Relationships & Rejected Framings

- **Cohesion over fragmentation:** if two files always change in the same commit and share private state, merge them into one deeper module with private helpers rather than passing half-baked structs back and forth.
- **Acyclic dependencies:** shared homes (`packages/`, area `lib/`) never import from features; features compose shared homes. Enforce import boundaries with lint.
- **Rejected framings:**
  - *"Every file must be tiny, so split every helper into its own exported module"* → creates shallow pass-through webs with poor locality. Keep functions small *inside* a deep module.
  - *"Mock everything so every function is unit-tested in isolation"* → locks tests to private implementation details and misses integration bugs.
  - *"Wrap every third-party package behind an abstraction layer"* → speculative indirection that violates the root **Smallest change** rule and fails the Deletion Test.

---

## 6. Deepening an Existing Module

When refactoring a shallow web of helpers, services, and wrappers into a deep module, classify every dependency it touches into one of four categories:

| Category | Examples | Strategy |
| --- | --- | --- |
| **1. In-process & pure** | Parsers, formatters, domain math, validation | Call directly; absorb into the module or shared `lib/`. No seam. |
| **2. In-process & local state** | In-memory caches, SQLite/local stores, deterministic queues | Call directly; reset state between tests. No seam unless swapped in prod. |
| **3. Process-edge / non-deterministic** | System clock, random IDs, filesystem paths | Pass a tiny value or function parameter (defaulting to the real one). |
| **4. Remote / external I/O** | Third-party HTTP APIs, email/SMS, payment gateways, remote DBs | Define a narrow seam with two real adapters (prod client + in-memory fake). |

### Testing strategy: replace, don't layer

When you deepen several shallow modules into one deeper module, **replace** their old brittle helper-level unit tests with behavioral tests against the new public entry point. Layering new integration tests on top of old mocked-internal tests doubles maintenance cost and freezes the old shallow shape in place.

---

*Deep-module vocabulary, diagrams, Deletion Test, dependency categories, and replace-don't-layer deepening are adapted from Matt Pocock's `codebase-design` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](../POCOCK-LICENSE)). Reader-load axes, state-scope hierarchy, single-boundary invariants, and the 30-second trace test are adapted from Lauren Tan's `principle-minimize-reader-load` (`cursor/plugins` `pstack`, MIT; see [`PSTACK-LICENSE`](../PSTACK-LICENSE)).*
