# Wireframe Workflow

`tori-design` `Wireframe` mode: the 9-step sequence for a brand-new screen, flow, major component or feel decision. `../SKILL.md` holds the design rules and the Mode & Scope Gate that sends work here.

---

## Terms

- **Option:** one numbered wireframe folder (`drafts/<feature>/NN-<name>/`) running the real frontend through the repo's kit, exploring one named direction. Its `view/` holds the code the app will ship.
- **Kit:** the repo's `developer-docs/design/wireframes/app-kit/` harness that runs real app code with backend seams swapped for fixtures. Copies zero tokens, primitives, components, or icons.
- **Feel decision:** a product choice with no logical single answer (navigation model, density, onboarding rhythm, empty-state voice).

---

## Inputs

Open items 1 to 4 in one call before writing a line of wireframe code; item 5 only when it applies:

1. **tori-design** [`SKILL.md`](../SKILL.md), [`rework.md`](./rework.md) and the repo's `design-contract.md` (format: [`design-contract.md`](./design-contract.md)). If the repo has no `design-contract.md`, note it is missing and read the app's token file and primitives folder directly.
2. **Repo doctrine:** the root `MANIFESTO.md` (`developer-docs/MANIFESTO.md` in a repo not yet realigned) and `developer-docs/design/AGENTS.md`. Stop and name the line if the request conflicts with either.
3. **Real frontend inventory:** the app's primitives folder, shared components, token stylesheet, scene/atmosphere entry, and the kit's component catalogue. See [`start-brief.md`](./start-brief.md) for the inventory checklist, caption format and render matrix.
4. **Option rules:** divergence axes and what follows the user's pick, in [`option-protocol.md`](./option-protocol.md), plus [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1.
5. **Kit rules**, when creating, updating or migrating a kit, or moving an approved option into the app: [`kit-architecture.md`](./kit-architecture.md). In a repo with a kit, its kit card comes before any component source.

Do not copy CSS, tokens, or components from another repo or from `backbone.css` into an existing app.

---

## Process

Follow these steps in order; never skip a step. With one option there is nothing to pick or merge, so steps 2, 7 and 8 drop out:

1. **Inventory first** (`tori-design` §0): list real primitives, shared components, and tokens. If an option needs a look the app lacks, add a variant or primitive to the **real frontend** (and register it on the kit catalogue) or use the nearest existing token and list the `design-contract.md` change you propose. Never create option-local tokens, colours, text sizes, radii, durations, z-values, or shadow primitives.
2. **Name three divergence axes** (see [`option-protocol.md`](./option-protocol.md)): pick three genuinely different directions that obey every `tori-design` rule. Give each option one sentence: `"this option bets that ___"`.
3. **Write the Five-Line Direction** (`tori-design` [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1B) and one-sentence screen purpose (§1D) once per option.
4. **Build three options to move**, or the number the user names, under `developer-docs/design/<subject>/drafts/<feature>/NN-<name>/`. Write each one's `view/` as the components the app will ship: data and actions come in as inputs, types match the app's, and styles live in the component. Only the stage, the caption and `index.html` are throwaway. Apply the [`rework.md`](./rework.md) §3 ordered passes to every option's code.
5. **Render every option** across desktop (`1440px`) and phone (`390px`), light and dark themes, and every state the feature has. Serve them with `wireframe`, capture them with `wireframe:shots`, and inspect them in the Playwright MCP, per [`browser.md`](../../tori-review/references/browser.md).
6. **Run Check below** on every option. Fix any failing option before showing it; never present a rule-breaking option as a bolder direction.
7. **First stop, the pick:** show the options with their `"bets that ___"` captions, one picture and one link each (**Show it in chat** in [`browser.md`](../../tori-review/references/browser.md)), recommend one, and ask the user to pick. They may name parts to keep from the others.
8. **Merge and polish without asking**, per [`option-protocol.md`](./option-protocol.md) §3, then run Check again on the result.
9. **Second stop, the final OK:** show the polished design and say which parts came from the other options. The OK moves it to `final/` and starts the build, or the plan when the feature has no approved one yet. The build's first step is `wireframe:move`, never a retype ([`kit-architecture.md`](./kit-architecture.md) §6). Never promote a draft without the OK.

---

## Check

Every option passes all gates before presentation. Each gate points to its home in `tori-design`; if an option cannot pass without breaking a rule, stop and name the rule.

- [ ] **Inventory obeyed** (`tori-design` §0): `design-contract.md` read (or noted missing); zero invented tokens, colours, text sizes, radii, durations, z-values, or option-local primitives.
- [ ] **Five-Line Direction written** (`philosophy-and-laws.md` §1B): distinct per option, inside the contract, zero empty template words.
- [ ] **One purpose named** (`philosophy-and-laws.md` §1D): one sentence per option; everything on screen serves it.
- [ ] **Ordered passes applied** (`rework.md` §3): spacing, atmosphere, icons, copy, type, shell/layout, visuals, motion/a11y applied to each option.
- [ ] **Lint, checklist, and renders clean**: `node <tori-review>/scripts/scan.mjs <option files>` clean, `rework.md` §4 checklist ticked per option, and `1440` + `390` light/dark renders inspected. `node <tori-review>/scripts/measure.mjs <url> --matrix --fail-on hl` exits 0.
- [ ] **Declared deviations only**: zero undeclared deviations from `design-contract.md`.
- [ ] **Divergence and kit integrity**: options differ on named allowed axes (not tokens or primitives); repo kit drift test passes.
- [ ] **Ready to move**: everything the app will ship sits in `view/` or `shared/`, with no `option.css`, no import from `app-kit/`, and an action behind every control.
- [ ] **Readable on a phone**: at `390` the whole design shows, and nothing in the kit covers it.
