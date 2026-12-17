---
name: tori-design-architect
description: >-
  Before designing or adding anything new a user sees — a screen, component,
  flow, feature, visual, or feel-based product decision — build 3 wireframe
  options on the real frontend following tori-design. Never use for minor UI
  adjustments; build a refinement prototype only when explicitly asked. Design
  rules live in tori-design.
when_to_use: >-
  "design a new page", "add a feature", "wireframe", "mockup", "prototype",
  "which layout", "explore options", "I'm not sure how it should feel", "how
  should this flow work", "show me options". Not for minor spacing, colour,
  copy, or single-control tweaks (edit directly with tori-design).
---

# Tori Design Architect

Start-of-work contract for new UI design and feel-based product decisions. `tori-design` holds every design rule, vision, and redline; this skill holds the start sequence, option protocol, and wireframe kit contract so options come out right on the first attempt.

---

## Scope Gate

Check the request before loading anything else:

- **New design or feel decision** (new screen, component, flow, feature, visual asset, or a product choice governed by feel rather than logic): run this skill in full and build **3 options**.
- **Design refinement** (after a pick, or on shipped UI): build **at most 1 prototype** showing what changed, and **only when the user explicitly asks for one**.
- **Minor adjustment** (spacing fix, colour step, copy line, single control): stop here. Edit directly in app code with `tori-design` loaded. Never start a prototype or run this skill for a minor adjustment.

---

## Terms

- **Option:** one numbered wireframe folder (`drafts/<feature>/NN-<name>/`) running the real frontend through the repo's kit, exploring one named direction.
- **Kit:** the repo's `developer-docs/design/wireframes/app-kit/` harness that runs real app code with backend seams swapped for fixtures. Copies zero tokens, primitives, components, or icons.
- **Feel decision:** a product choice with no logical single answer (navigation model, density, onboarding rhythm, empty-state voice).

---

## Inputs

Load in this exact order before writing a line of wireframe code:

1. **`tori-design` `SKILL.md`** and the repo's `design-contract.md` (format: [`design-contract.md`](../tori-design/references/design-contract.md)). If the repo has no `design-contract.md`, note it is missing and read the app's token file and primitives folder directly.
2. **Repo doctrine:** `developer-docs/MANIFESTO.md` and `developer-docs/design/AGENTS.md`. Stop and name the rule if the request conflicts with either.
3. **Real frontend inventory:** the app's primitives folder, shared components, token stylesheet, scene/atmosphere entry, and the kit's component catalogue. See [`references/start-brief.md`](./references/start-brief.md) for the inventory checklist and reading list by task.
4. **Protocol and kit rules (on demand):**
   - Option rules, divergence axes, and the three outcomes: [`references/option-protocol.md`](./references/option-protocol.md).
   - Kit contract, roles, and drift test spec (when creating, updating, or migrating a kit): [`references/kit-architecture.md`](./references/kit-architecture.md).

Do not load `tori-review` during design work (it is manual-only). Do not copy CSS, tokens, or components from another repo or from `backbone.css` into an existing app.

---

## Process

Follow these steps in order; never skip a step:

1. **Inventory first** (`tori-design` §0): list real primitives, shared components, and tokens. If an option needs a look the app lacks, add a variant or primitive to the **real frontend** (and register it on the kit catalogue) or list a `design-contract.md` change for user approval. Never create option-local tokens, colours, text sizes, radii, durations, z-values, or shadow primitives.
2. **Name three divergence axes** (see [`references/option-protocol.md`](./references/option-protocol.md)): pick three genuinely different directions that obey every `tori-design` rule. Give each option one sentence: `"this option bets that ___"`.
3. **Write the Five-Line Direction** (`tori-design` [`philosophy-and-laws.md`](../tori-design/references/philosophy-and-laws.md) §1B) and one-sentence screen purpose (§1D) once per option.
4. **Build three options** under `developer-docs/design/<subject>/drafts/<feature>/NN-<name>/`, each loading from `app-kit/` with only a delta `option.css`. Apply `tori-design` §4 ordered passes to every option's code.
5. **Render every option** across desktop (`1440px`) and phone (`390px`), light and dark themes, and every state the feature has. Inspect the renders visually.
6. **Run Check below** on all three options. Fix any failing option before showing it; never present a rule-breaking option as a bolder direction.
7. **Present and wait for the user's decision:** show the three options with their `"bets that ___"` captions and ask the user to pick one of the three outcomes:
   - **None accepted:** user gives new requirements or guidance; archive all three and build three new options with continuing numbers.
   - **One accepted:** keep it, move the other two to `archive/` immediately.
   - **Hybrid:** user names parts to keep (up to all three) or asks for a full merge with creative freedom; build one merged prototype, archive the three sources, and re-verify symmetry, hierarchy, and one-purpose.

Approval is the user's alone. Never promote a draft to `final/` without explicit approval.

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
- [ ] **Ordered passes applied** (`tori-design` §4): spacing, atmosphere, icons, copy, type, shell/layout, visuals, motion/a11y applied to each option.
- [ ] **Lint, checklist, and renders clean**: `node <tori-review>/scripts/scan.mjs <option files> --since HEAD` clean, `tori-design` §5 checklist ticked per option, and `1440` + `390` light/dark renders inspected.
- [ ] **Declared deviations only**: zero undeclared deviations from `design-contract.md`.
- [ ] **Divergence and kit integrity**: three options differ on named allowed axes (not tokens or primitives); repo kit drift test passes.

---

## Hand-offs

| Concern | Owner |
| --- | --- |
| Design rules, tokens, materials, motion, copy, a11y, redlines, `design-contract.md` | `tori-design` |
| Start sequence, 3-option protocol, divergence, kit contract | `tori-design-architect` (this skill) |
| Scored review of built UI; minor patches | `tori-review` design playbook (user-invoked) |
| Stage folders, kit existence, and placement (`design/AGENTS.md`, `scan.mjs`) | `tori-repo` |
| Audit of repo and kit structure | `tori-review` repo playbook (user-invoked) |

---

*Inputs / Process / Outputs / Check contract shape adapted from the [ICM Architect](https://arxiv.org/abs/2603.16021) skill by Jake Van Clief, MIT (see [`../tori-repo/ICM-LICENSE`](../tori-repo/ICM-LICENSE)).*
