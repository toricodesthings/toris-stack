# Comment Psycho

The best comment is the code's contract and type contract. Every other comment is either dead noise (`KILL`) or a missing type, boundary guard, test, or lint rule (`CONTRACT-ENCODE`).

**Target:** the diff or files the kickoff names. A `repo` review sends the whole repo's source.

---

## 1. Pre-Scan Everything

Search the target for every comment marker (`//`, `/*`, `#` in code) and every suppression or tag token:

```sh
rg -n --no-heading -e '//|/\*|^\s*#' -e '@ts-ignore|@ts-expect-error|eslint-disable|oxlint-disable|prettier-ignore|oxfmt-ignore' -e 'TODO|FIXME|HACK|NOTE|IMPORTANT|shortcut:' <target>
```

Drop matches inside strings and URLs by reading the line. Judge every remaining hit: never sample.

## 2. The Keep Leash

A comment survives only when it is one of these five. Doubt kills it.

1. A legal or license header.
2. A proven external platform, library or protocol quirk, verified on a live path.
3. Public API contract docs for a guarantee the type signature cannot express.
4. A style-only formatter or lint ignore.
5. An issue or RFC link for a constraint the code cannot express, or a `shortcut:` debt tag that `repo/shortcut-format` accepts.

## 3. Classify Every Kill

- **`KILL`:** narration, section banners, commented-out code, JSDoc that restates types, workaround excuses, and any correctness, safety or complexity suppression (`typescript/ban-ts-comment` flags the TypeScript ones). A suppression also flags the symbol it hides as `MUST KILL`.
- **`CONTRACT-ENCODE` (`MUST KILL`):** internal surprises, `do not remove` / `careful` / `do not change` warnings, and long justifications. Trace the symbol first (`git log -S '<symbol>'`), then name the cheapest structural replacement: a narrower type, branded primitive or discriminated union; a boundary guard; a rename or deep-module extract; a behavioural test; or a lint rule.

## 4. Report

1. **Counts:** comments scanned, `KILL`, `CONTRACT-ENCODE`, kept.
2. **Findings:** `Action | Where | Comment / Suppression | Contract / Type Replacement`, one row per kill, citing `file:line`.
3. **Kept:** each surviving comment with the leash clause (1–5) that saved it.
4. **Not checked:** files or languages you could not scan.

Edit nothing. Offer to delete the approved comments and apply the approved encodings once the user confirms.

---

*Adapted from Lauren Tan's `no-comments` and `comment-sicko` (`cursor/plugins` pstack), MIT; see `../../tori-agents-writing/PSTACK-LICENSE`.*
