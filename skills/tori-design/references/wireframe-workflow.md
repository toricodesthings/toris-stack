# Wireframe Workflow

`tori-design` `Wireframe` mode: the 9-step sequence for a brand-new screen, flow, major component or feel decision. `../SKILL.md` holds the design rules and the Mode & Scope Gate that sends work here.

---

## Terms

- **Option:** one numbered wireframe folder (`drafts/<feature>/NN-<name>/`) running the real frontend through the repo's kit, exploring one named direction.
- **Kit:** the repo's `developer-docs/design/wireframes/app-kit/` harness that runs real app code with backend seams swapped for fixtures. Copies zero tokens, primitives, components, or icons.
- **Feel decision:** a product choice with no logical single answer (navigation model, density, onboarding rhythm, empty-state voice).

---

## Inputs

Load in this exact order before writing a line of wireframe code:

1. **tori-design** [`SKILL.md`](../SKILL.md), [`rework.md`](./rework.md) and the repo's `design-contract.md` (format: [`design-contract.md`](./design-contract.md)). If the repo has no `design-contract.md`, note it is missing and read the app's token file and primitives folder directly.
2. **Repo doctrine:** `developer-docs/MANIFESTO.md` and `developer-docs/design/AGENTS.md`. Stop and name the rule if the request conflicts with either.
3. **Real frontend inventory:** the app's primitives folder, shared components, token stylesheet, scene/atmosphere entry, and the kit's component catalogue. See [`start-brief.md`](./start-brief.md) for the inventory checklist and reading list by task.
4. **Protocol and kit rules (on demand):**
   - Option rules, divergence axes, and what follows the user's pick: [`option-protocol.md`](./option-protocol.md).
   - Kit contract, roles, and drift test spec (when creating, updating, or migrating a kit): [`kit-architecture.md`](./kit-architecture.md).

Do not copy CSS, tokens, or components from another repo or from `backbone.css` into an existing app.

---

## Process

Follow these steps in order; never skip a step:

1. **Inventory first** (`tori-design` §0): list real primitives, shared components, and tokens. If an option needs a look the app lacks, add a variant or primitive to the **real frontend** (and register it on the kit catalogue) or use the nearest existing token and list the `design-contract.md` change you propose. Never create option-local tokens, colours, text sizes, radii, durations, z-values, or shadow primitives.
2. **Name three divergence axes** (see [`option-protocol.md`](./option-protocol.md)): pick three genuinely different directions that obey every `tori-design` rule. Give each option one sentence: `"this option bets that ___"`.
3. **Write the Five-Line Direction** (`tori-design` [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1B) and one-sentence screen purpose (§1D) once per option.
4. **Build three options** under `developer-docs/design/<subject>/drafts/<feature>/NN-<name>/`, each loading from `app-kit/` with only a delta `option.css`. Apply the [`rework.md`](./rework.md) §3 ordered passes to every option's code.
5. **Render every option** across desktop (`1440px`) and phone (`390px`), light and dark themes, and every state the feature has. Inspect the renders visually.
6. **Run Check below** on all three options. Fix any failing option before showing it; never present a rule-breaking option as a bolder direction.
7. **First stop, the pick:** show the three options with their `"bets that ___"` captions, recommend one, and ask the user to pick. They may name parts to keep from the others.
8. **Merge and polish without asking**, per [`option-protocol.md`](./option-protocol.md) §3, then run Check again on the result.
9. **Second stop, the final OK:** show the polished design and say which parts came from the other options. The OK moves it to `final/` and starts the build, or the plan when the feature has no approved one yet. Never promote a draft without it.

---

## Outputs

- Three numbered option folders under `drafts/<feature>/NN-<name>/`, each containing `index.html` (loading from `app-kit/`) and delta-only `option.css`.
- One `"bets that ___"` caption and one Five-Line Direction per option.
- Rendered captures for desktop (`1440px`) and phone (`390px`), light and dark, covering every feature state.

---

## Check

Every option passes all gates before presentation. Each gate points to its home in `tori-design`; if an option cannot pass without breaking a rule, stop and name the rule.

- [ ] **Inventory obeyed** (`tori-design` §0): `design-contract.md` read (or noted missing); zero invented tokens, colours, text sizes, radii, durations, z-values, or option-local primitives.
- [ ] **Five-Line Direction written** (`philosophy-and-laws.md` §1B): distinct per option, inside the contract, zero empty template words.
- [ ] **One purpose named** (`philosophy-and-laws.md` §1D): one sentence per option; everything on screen serves it.
- [ ] **Ordered passes applied** (`rework.md` §3): spacing, atmosphere, icons, copy, type, shell/layout, visuals, motion/a11y applied to each option.
- [ ] **Lint, checklist, and renders clean**: `node <tori-review>/scripts/scan.mjs <option files> --since HEAD` clean, `rework.md` §4 checklist ticked per option, and `1440` + `390` light/dark renders inspected. `node <tori-review>/scripts/measure.mjs --matrix --fail-on hl` exits 0.
- [ ] **Declared deviations only**: zero undeclared deviations from `design-contract.md`.
- [ ] **Divergence and kit integrity**: three options differ on named allowed axes (not tokens or primitives); repo kit drift test passes.

---

## Hand-offs

| Concern | Owner |
| --- | --- |
| Design rules, tokens, materials, motion, copy, a11y, redlines, `design-contract.md` | `tori-design` |
| Start sequence, 3-option protocol, divergence, kit contract | `tori-design` `Wireframe` mode (this file) |
| Scored review of built UI | `tori-review` design playbook, when the user asks for a review |
| Stage folders, kit existence, and placement (`design/AGENTS.md`, `scan.mjs`) | `tori-repo` |
| Audit of repo and kit structure | `tori-review` repo playbook (user-invoked) |

---

*Inputs / Process / Outputs / Check contract shape adapted from the [ICM Architect](https://arxiv.org/abs/2603.16021) skill by Jake Van Clief, MIT (see [`../../tori-repo/ICM-LICENSE`](../../tori-repo/ICM-LICENSE)).*
