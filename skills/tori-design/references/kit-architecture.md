# Wireframe Kit Architecture

Read this when setting up `developer-docs/design/wireframes/app-kit/`, migrating a copy-style wireframe folder, adding a new component, or merging an approved option into app code.

---

## Contents

1. The Kit Contract
2. Kit Roles
3. Reference Implementations
4. Migration Recipe
5. Drift Test Specification
6. Lifecycle Rules: New Components & the Move
7. The Three Commands

---

## 1. The Kit Contract

A wireframe runs the real frontend. Build the kit on the stack the app runs.

- **One source of truth:** tokens, stylesheets, primitives, shared components, views, and scene art load directly from the app's real source tree. The kit copies none of them.
- **Same stack as the app:** use the app's own framework, language, bundler, and dev server: no second toolchain, no static HTML replica, no parallel stylesheet.
- **Minimum seams:** swap only modules that require a live backend (network, auth, persistence) for deterministic fixtures. Avoid aliasing or forking any UI module.
- **Roles, not prescribed filenames:** every kit implements the roles in §2 using whatever file layout and naming conventions the app's stack already uses.
- **Option = `index.html` + `view/`:** each `drafts/<feature>/NN-<name>/` copies `assets/kit/option.html` and keeps everything the app will ship in `view/`: components, types, store, sample data and new icons. The `index.html` is throwaway; `view/` moves into the app as it is (§6).
- **`view/` has the app's shape:** data and actions come in as inputs, types match the app's real module (a timestamp stays a timestamp), and files carry the names they will ship under. Every control calls an action, even when the sample does nothing, because a button without one has to be rewritten after the move.
- **No option stylesheet:** styles live inside each component. In an app with one global stylesheet, nest them under one class named after the feature, because a loose `.ghost` or `.open` hits the app's own class after the move. A `view/` loads its own styles after the app's, the order the app will use. They declare zero new tokens, colours, text sizes, radii, durations, or z-values (`tori-design` §0).
- **Feature and kit stay apart:** parts that several options use go in `drafts/<feature>/shared/`, never in `app-kit/`, and nothing in `view/` imports from `app-kit/`. Code that only starts the wireframe stays in `index.html` or beside it.
- **Never drifts:** a failing test in the repo's test suite enforces the five drift checks in §5.
- **Catalogue completeness:** a new primitive, shared component, or icon is not done until it is rendered on the kit's component catalogue.
- **Zero external dependencies:** no CDN links, external font services, or third-party scripts (same rule as `tori-design`).
- **Optional gallery:** a root `index.html` gallery is optional. It enforces one active set per feature, records archive reasons, and reads one small file per feature, because agents working in parallel overwrite one shared list.

---

## 2. Kit Roles

| Role | Responsibility |
| --- | --- |
| **Dev-server config** | Serves the repo root so options import real app modules, swapping only backend seams (auth, API, storage) for fixtures. Answers `http://localhost` on a free port, so two worktrees can both run. |
| **Fixtures** | Deterministic local data for every domain state (populated, empty, loading, error, edge cases) with zero network calls. |
| **Screen map & driver** | Drives real app views through every state via query parameters (for example `?page=`, `?fail=`, `?still`, `?bare`, `?open=`) so captures are reproducible. |
| **Mount entry** | Imports the app's real stylesheet, scene/atmosphere layer, and views; mounts the requested screen and appends the `.wf-caption`. Number and arrow keys open the sibling option at the same screen and state, except while typing. |
| **Phone fit** | An app that ships at a fixed width clips on a phone: when `screen.width` is smaller, the mount entry sets the viewport meta to that width, so the whole design shows and pinch-zoom works. A responsive app keeps `width=device-width`. Nothing in the kit covers the design or its state buttons. |
| **Stage** | One shared frame (the app's shell, window or page) that takes any `view/` and its state buttons. A feature never copies it. |
| **Kit card** | One generated page listing each primitive and shared component, its inputs and when to use it. Agents read it instead of every source file. |
| **`kit.css`** | Styles only `.wf-caption`, catalogue layout helpers (`.wf-sheet`, `.wf-row`, `.wf-icons`), and `[data-still]` animation freeze. Declares zero custom properties (`--x:`). Starter: [`../assets/kit/kit.css`](../assets/kit/kit.css). |
| **`option.html` starter** | Minimal HTML entry copied into each `drafts/<feature>/NN-<name>/index.html`; loads `kit.css` and calls `mount({ name, view, options, caption })`. Starter: [`../assets/kit/option.html`](../assets/kit/option.html). |
| **Component catalogue** | A page rendering every primitive, shared component, and icon exported by the app across all states (default, hover, focus, disabled, loading, error). |

---

## 3. Reference Implementations

`../Mistwood/developer-docs/design/wireframes/app-kit/` fills every role in §2 on the app's own toolchain. Its dev-server config redirects one module, the auth client, to fixtures; every other import resolves to the real `src/`. It is a responsive web page, so it needs no phone fit. `../Wisp/developer-docs/design/wireframes/app-kit/` is the fixed-width desktop case. Read both for the seams; the layout and commands come from §1 and §7.

---

## 4. Migration Recipe (Copy-Style Kit → Inherited Kit)

When a repository has an older static wireframe folder with copied CSS or duplicated markup:

1. **Delete the copied stylesheet and duplicated markup:** remove every copied token file, reset, and cloned component from `developer-docs/design/`.
2. **Create `developer-docs/design/wireframes/app-kit/`** implementing the seven roles in §2 on the app's existing stack, pointing directly at the app's real stylesheet and source modules.
3. **Move backend dependencies behind fixtures:** identify the minimal set of network/auth/data modules and swap only those in the kit's dev-server config.
4. **Copy the starters:** place [`../assets/kit/option.html`](../assets/kit/option.html) and [`../assets/kit/kit.css`](../assets/kit/kit.css) in `app-kit/`, adjusting only the mount entry path.
5. **Add the drift test (§5)** to the repository's normal test suite so copied tokens or missing catalogue entries fail CI.

### Option stylesheets → movable views

A kit that inherits but still gives each option an `option.css` keeps working, and the `tori-repo` scan only warns. Convert it when its next feature starts:

1. Add the phone fit, the stage and the kit card to `app-kit/`.
2. Move each open draft's components into its `view/`, its CSS into those components, and the feature's files out of `app-kit/` into `drafts/<feature>/shared/`. Leave `final/` and `archive/` alone.
3. Add the three commands (§7) last. Once `package.json` has all three, the scan reports an old-layout draft as an error.

---

## 5. Drift Test Specification

Write one automated test in the repository's own test runner covering all five checks below. Skip the test cleanly when `developer-docs/` is absent (for example in a trimmed distribution checkout).

1. **Catalogue completeness:** read every exported primitive, shared component, and icon from the app's UI source tree and assert each export appears in the kit's component catalogue. Fail with the missing symbol names.
2. **Zero custom properties in `kit.css`:** scan `developer-docs/design/wireframes/app-kit/kit.css` and fail if it contains any CSS custom property declaration (`--<name>:`). `kit.css` may consume `var(--...)` from the app's stylesheet, never define new ones.
3. **Zero inline icon paths in kit code:** scan every source file inside `app-kit/` and fail if any file contains an inline `<path` element. Icons must be imported from the app's real icon module.
4. **Views pass the app's type check:** include `app-kit/`, `drafts/**/view/` and `drafts/**/shared/` in the app's own type check, with its settings, and fail on any error. A looser check hides errors that appear only after the move.
5. **Stand-ins keep up:** declare each backend stand-in with the type of the module it replaces, or compare their exports. When the app starts importing something the stand-in lacks, the wireframe goes blank while every other check still passes.

---

## 6. Lifecycle Rules: New Components & the Move

- **New component rule:** when an option needs a new primitive, variant, or shared component, build it in the **real frontend** first and add it to the kit's component catalogue. A new component is incomplete until the catalogue renders it and the drift test passes.
- **Move, never retype:** once the user approves an option and it sits in `final/`, run `wireframe:move` (§7). Retyping an approved component costs its whole length in tokens and brings back bugs the wireframe had solved.
- **Prove the move:** compare `wireframe:shots` from before and after, in every state. Fix a difference before the backend starts.
- **What is left to write:** real data behind the store, the backend, and the cases the samples skipped.
- **One copy after the move:** the option's `index.html` mounts the real app view with sample data, and `view/` is gone, so the wireframe can't drift.
- **No move command yet:** `git mv` the files and fix their imports by hand. Still never retype them.

---

## 7. The Three Commands

Every repo with a kit has these in its root `package.json`, under these names. The scripts behind them belong to the repo, because each stack moves and captures differently.

| Command | Does | Ends by printing |
| --- | --- | --- |
| `wireframe` | Serves the kit on a free port | `http://localhost:<port>/…` for each open option |
| `wireframe:shots <feature>/<option>` | Captures every state at `1440` and `390`, light and dark, plus one contact sheet, into `developer-docs/design/wireframes/shots/<feature>/<option>/` | One image line per picture, ready to paste into chat |
| `wireframe:move <feature>/<option>` | Moves `view/` and the `shared/` parts it imports to their app folders, rewrites imports, registers new icons, points `index.html` at the app's view, then runs the type check and lint | Each file moved and each error left for you to fix |

- `wireframe:move` stops before it touches anything when the option isn't in `final/` or a target file already exists.
- `wireframe:shots` finds options and their states itself, and runs the repo's own Playwright. A hand-kept list or a fixed browser path breaks for the next agent.
- `shots/` is git-ignored and stays put when the option changes stage, because moving a picture breaks it in the chat that shows it.
- In T3 Code, add a `Wireframes` action to `t3.json` that runs `wireframe`, with `"icon": "play"` and `"stopOnSettle": true`.
