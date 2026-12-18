# design — staged design work and wireframe kit

Every design change lives here. Use `tori-design` `Wireframe` mode before any new design (how many options, divergence axes, outcomes, and refinement rules live there); reviews, minor fixes and tweaks get zero options. Only the user approves.

```
<subject>/   drafts/<feature>/NN-<name>/   final/<feature>/   archive/<feature>/
wireframes/app-kit/
```

Subjects are what gets designed: `wireframes/`, `mascot/`, `logo/`. Create a subject with its first draft, never empty.

## Inputs

- Read `../MANIFESTO.md` and the repo's `design-contract.md` (if present).
- Use `tori-design` `Wireframe` mode for new screens, flows, major components, or feel decisions (zero options for reviews, minor fixes, or tweaks), and `tori-design` for all UI rules.
- Do not load `archive/` unless continuing a prior direction.

## Process

- **Stages:** `drafts/` (in review) → `final/` (approved) → `archive/` (lost or superseded). Move folders between stages; never delete one, never edit `archive/`.
- **Numbers:** `NN` never repeats within a subject: the highest in `drafts/` + `archive/`, plus one.
- **Paths:** a draft loads only its own files and `app-kit/`; nothing in `final/` reaches into `drafts/` or `archive/`.
- **Approval:** only the user moves or approves a draft into `final/<feature>/`. The plan in `../updates/` links it by path.
- **Moves:** before moving or renaming a folder, check every path to it in `../updates/` and `../archive/`.

## Kit

- A wireframe runs the real app code on the app's own stack via `{kit path, e.g. developer-docs/design/wireframes/app-kit/}` (served on `{port}`).
- The kit copies no token, primitive, component, or icon; `option.css` holds only the delta over the app's real stylesheet.
- A failing kit test at `{test path}` keeps the catalogue complete and blocks copied tokens or inline icon paths.

## Outputs

- Numbered option folders under `drafts/<feature>/NN-<name>/` (`index.html` loading from `app-kit/` + delta `option.css`), promoted to `final/<feature>/` upon user approval.

## Check

- Every design file sits under `<subject>/{drafts,final,archive}/` (or `wireframes/app-kit/`).
- Every active wireframe option loads from `app-kit/` and passes the kit test at `{test path}`.
