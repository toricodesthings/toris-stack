# Implicit State Machines

No implicit state machines. Every multi-phase lifecycle or mutually exclusive variant belongs in an explicit discriminated union with legal transitions and exhaustive matching.

**Target:** the diff, module or folder the kickoff names.

---

## 1. Pre-Scan First

Run the deterministic pre-scanner over the whole target:

```sh
node <tori-review>/scripts/state-scan.mjs --json <target>
```

It flags four candidate rules: `boolean-cluster`, `optional-bag`, `non-exhaustive-switch` and `mutable-phase-assign`. Then read the surrounding diff or module for implicit state machines a script cannot see: setters that must run in a fixed order, a flag reset in one branch and forgotten in another, or an async callback that overwrites newer state. Judge every hit: never sample.

## 2. Separate State Machines from Orthogonal Flags

Every script hit becomes a verified finding or a **Dismissed** row with its reason. A flag pair is orthogonal when every combination is legal (a dark-mode toggle beside a help panel, independent config booleans). A pair is coupled when one combination is nonsense (`isLoading && hasError`) or one flag only means something while another holds.

## 3. Classify Every Verified Finding

- **`MODEL-EXPLICIT`:** coupled booleans, optional-field bags, or ad-hoc mutable phase variables. Prescribe the exact union (each `kind` with its payload) and the legal transition map or reducer. For TypeScript syntax, link [`typescript-best-practices/references/patterns.md`](../../typescript-best-practices/references/patterns.md) (`Discriminated unions`, `Explicit state transitions`).
- **`EXHAUSTIVE-CHECK`:** a branch over a state or variant discriminant with no exhaustive fallback. Prescribe an inline `const _exhaustive: never = x;` in the default arm, or the language's equivalent.

## 4. Report

1. **Verdict:** `Clean`, `Needs modeling`, or `Implicit state hazards` (a coupled combination is reachable at runtime, or a stale async write can land).
2. **Counts:** files scanned, `MODEL-EXPLICIT`, `EXHAUSTIVE-CHECK`, dismissed.
3. **Findings:** `Action | Where | Current Shape | Explicit Model`, one row per finding, citing `file:line`.
4. **Dismissed:** `Where | Rule | Why orthogonal`.
5. **Not checked:** files, languages or runtime paths you could not scan.

Edit nothing. Offer to apply the approved refactors once the user confirms.
