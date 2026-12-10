# design — every design iteration, staged

Every design change starts here. Only the user approves.

```
<subject>/   drafts/<feature>/NN-<name>/   final/<feature>/   archive/<feature>/
```

Subjects are what gets designed: `wireframes/`, `mascot/`, `logo/`. Create a subject with its first draft, never empty.

## Rules

- **Stages:** `drafts/` (in review) → `final/` (approved) → `archive/` (lost or superseded). Move folders between stages; never delete one, never edit `archive/`.
- **Numbers:** `NN` never repeats within a subject: the highest in `drafts/` + `archive/`, plus one.
- **Options:** design work (a request that adds or changes a screen, component or visual asset) starts with **3** genuinely different options in `drafts/<feature>/`, unless the user names another number.
- **Narrowing:** when the user keeps one option, move the others to `archive/<feature>/` at once. Refine the kept draft in place until the user approves it.
- **Paths:** a draft loads only its own files and the subject's shared kit; nothing in `final/` reaches into `drafts/` or `archive/`.
- **Approval:** the kept draft → `final/<feature>/`. The plan in `../updates/` links it by path.
- Moving or renaming a folder: first check every path to it in `../updates/` and `../archive/`.
