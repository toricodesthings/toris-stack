# Wireframe Kit Architecture

Read this when setting up `developer-docs/design/wireframes/app-kit/`, migrating a copy-style wireframe folder, adding a new component, or merging an approved option into app code.

---

## 1. The Kit Contract

A wireframe runs the real frontend. Build the kit on the stack the app runs.

- **One source of truth:** tokens, stylesheets, primitives, shared components, views, and scene art load directly from the app's real source tree. The kit copies none of them.
- **Same stack as the app:** use the app's own framework, language, bundler, and dev server: no second toolchain, no static HTML replica, no parallel stylesheet.
- **Minimum seams:** swap only modules that require a live backend (network, auth, persistence) for deterministic fixtures. Avoid aliasing or forking any UI module.
- **Roles, not prescribed filenames:** every kit implements the roles in §2 using whatever file layout and naming conventions the app's stack already uses.
- **Option = `index.html` + `option.css`:** each option folder under `drafts/<feature>/NN-<name>/` copies `assets/kit/option.html` and adds an `option.css` holding only the delta over the app's real stylesheet. `option.css` declares zero tokens, colours, text sizes, radii, durations, or z-values (`tori-design` §0).
- **Never drifts:** a failing test in the repo's test suite enforces the four drift checks in §5.
- **Catalogue completeness:** a new primitive, shared component, or icon is not done until it is rendered on the kit's component catalogue.
- **Zero external dependencies:** no CDN links, external font services, or third-party scripts (same rule as `tori-design`).
- **Optional gallery:** a root `index.html` gallery listing active sets is optional; when present, it enforces one active set per feature and records archive reasons.

---

## 2. Kit Roles

| Role | Responsibility |
| --- | --- |
| **Dev-server config** | Serves the repo root so options import real app modules, swapping only backend seams (auth, API, storage) for fixtures. |
| **Fixtures** | Deterministic local data for every domain state (populated, empty, loading, error, edge cases) with zero network calls. |
| **Screen map & driver** | Drives real app views through every state via query parameters (for example `?page=`, `?fail=`, `?still`, `?bare`, `?open=`) so captures are reproducible. |
| **Mount entry** | Imports the app's real stylesheet, scene/atmosphere layer, and views; mounts the requested screen and appends the `.wf-caption` overlay. `1` to `3` and the arrow keys open the sibling option at the same screen and state, except while typing. |
| **`kit.css`** | Styles only `.wf-caption`, catalogue layout helpers (`.wf-sheet`, `.wf-row`, `.wf-icons`), and `[data-still]` animation freeze. Declares zero custom properties (`--x:`). Starter: [`../assets/kit/kit.css`](../assets/kit/kit.css). |
| **`option.html` starter** | Minimal HTML entry copied into each `drafts/<feature>/NN-<name>/index.html`; loads `kit.css`, `./option.css`, and calls `mount({ name, caption })`. Starter: [`../assets/kit/option.html`](../assets/kit/option.html). |
| **Component catalogue** | A page rendering every primitive, shared component, and icon exported by the app across all states (default, hover, focus, disabled, loading, error). |

---

## 3. Reference Implementation

`../Mistwood/developer-docs/design/wireframes/app-kit/` fills every role in §2 on the app's own toolchain. Its dev-server config redirects one module, the auth client, to fixtures; every other import resolves to the real `src/`.

---

## 4. Migration Recipe (Copy-Style Kit → Inherited Kit)

When a repository has an older static wireframe folder with copied CSS or duplicated markup:

1. **Delete the copied stylesheet and duplicated markup:** remove every copied token file, reset, and cloned component from `developer-docs/design/`.
2. **Create `developer-docs/design/wireframes/app-kit/`** implementing the seven roles in §2 on the app's existing stack, pointing directly at the app's real stylesheet and source modules.
3. **Move backend dependencies behind fixtures:** identify the minimal set of network/auth/data modules and swap only those in the kit's dev-server config.
4. **Copy the starters:** place [`../assets/kit/option.html`](../assets/kit/option.html) and [`../assets/kit/kit.css`](../assets/kit/kit.css) in `app-kit/`, adjusting only the mount entry path.
5. **Add the drift test (§5)** to the repository's normal test suite so copied tokens or missing catalogue entries fail CI.

---

## 5. Drift Test Specification

Write one automated test in the repository's own test runner covering all four checks below. Skip the test cleanly when `developer-docs/` is absent (for example in a trimmed distribution checkout).

1. **Catalogue completeness:** read every exported primitive, shared component, and icon from the app's UI source tree and assert each export appears in the kit's component catalogue. Fail with the missing symbol names.
2. **Zero custom properties in `kit.css`:** scan `developer-docs/design/wireframes/app-kit/kit.css` and fail if it contains any CSS custom property declaration (`--<name>:`). `kit.css` may consume `var(--...)` from the app's stylesheet, never define new ones.
3. **Zero inline icon paths in kit code:** scan every source file inside `app-kit/` and fail if any file contains an inline `<path` element. Icons must be imported from the app's real icon module.
4. **Zero shared values in `option.css`:** scan every `drafts/*/*/option.css` and fail if it declares a `border-radius`, a `transition` or `animation` duration literal, or a numeric `z-index`. The `tori-repo` scan's `wireframe-kit` check does this too.

---

## 6. Lifecycle Rules: New Components & Approval Merge

- **New component rule:** when an option needs a new primitive, variant, or shared component, build it in the **real frontend** first and add it to the kit's component catalogue. A new component is incomplete until the catalogue renders it and the drift test passes.
- **Approval merge of `option.css`:** once the user approves an option and promotes it to `final/`, fold the delta rules from `option.css` into the app's real stylesheets and components during implementation. After the feature ships, no production rule remains stranded in `option.css`.
