# Option Protocol

Read this when planning the three design directions, handling user feedback after review, or deciding whether a request needs options or a direct edit.

---

## 1. New Design = 3 Options, 3 Directions

The 3-option rule applies only to a genuinely new screen, a new flow, a new major component with no precedent, or a feel-based product decision where the user wants options. Each of those starts with **exactly 3 wireframe options** exploring **3 genuinely different design directions**.

It never applies to a UI review, a bug fix, a minor fix or tweak, light polish or unslop, a single-control edit, or a refinement on existing UI: those get 0 options.

- All three options obey every rule in `tori-design` and the repo's `design-contract.md`.
- Together, the three options exhaust the viable design space for the request.
- Build three real bets: omit a fourth option and omit a "safe default" filler option.

### Product Feel Decisions

Apply the same 3-option rule to product design decisions where the right answer depends on **feel**, not logic:

- Navigation model (sidebar vs rail vs top bar vs modal hub)
- Density and breathing room within the `4px` ladder
- Onboarding or multi-step rhythm
- Empty-state voice and focal moment
- Information grouping when several mental models are equally valid

When a decision has a clear logical or technical answer, decide directly instead of prototyping.

---

## 2. Divergence Axes

Name three distinct axes before building and state each option's bet in its caption: `"this option bets that ___"`.

**Allowed divergence axes (inside `tori-design` rules):**
- **Layout topology:** single column, split pane, alcove, stepped sheet, or stacked groups.
- **Information hierarchy:** what leads the eye first, what moves to Layer 2, and how facts group.
- **Focal moment:** which single element earns the screen's visual richness (`tori-design` [`philosophy-and-laws.md`](./philosophy-and-laws.md) §1B).
- **Interaction model:** inline edit vs drawer, progressive reveal vs flat scan, keyboard-first vs direct manipulation.
- **Density:** tighter or airier rhythm staying strictly on the `4px` spatial ladder.
- **World / atmosphere:** ground temperature or scene framing within [`tokens-surfaces-and-materials.md`](./tokens-surfaces-and-materials.md) §1 and the app's contract.
- **Motion personality:** calm vs crisp response within the app's spring ladder ([`motion-and-physics.md`](./motion-and-physics.md)).

**Out-of-bounds axes (rule breaks, never directions):**
Different token files, different font families, off-grid spacing, invented colours or radii, a second accent hue, or option-local primitives. Any variation on these is a `tori-design` violation, not a direction.

### Worked Example: Mistwood Account Page

Three directions for the same account settings screen, all using identical tokens, primitives, and surface ladder:

| Option | Direction | Bet (`"this option bets that ___"`) |
| --- | --- | --- |
| `01-grouped-rows` | Grouped rows by intent (Profile, Security, Danger) | users scan settings by topic and want related actions beside each other |
| `02-single-card` | One unified card with quiet dividers and a single primary action | the account screen is visited rarely and feels calmer as one quiet sheet |
| `03-one-row-at-a-time` | Compact summary list where each row expands or opens an alcove on demand | most visits change one field, so hiding secondary controls lowers visual load |

All three stay inside the contract; none invents a colour, size, or primitive; a user can tell them apart in one glance.

---

## 3. The Three Outcomes After Review

Once the user reviews the three options, exactly one of three outcomes follows. Folder paths, stage moves, and numbering mechanics live in the repo's `developer-docs/design/AGENTS.md` (see [`tori-repo`](../../tori-repo/assets/templates/developer-docs/design/AGENTS.md)).

1. **None accepted:**
   - The user supplies new requirements or guidance.
   - Move all three options to the `archive/` stage and build **three new options** under the new guidance.
   - Option numbers continue sequentially (`04`, `05`, `06`); never reuse archived numbers.
2. **One accepted:**
   - Keep the accepted option.
   - Move the other two to `archive/` immediately so only the active candidate remains in `drafts/`.
3. **Hybrid:**
   - Either the user names which parts of each option to keep (up to all three combined), or requests a full-scale merge with full creative freedom.
   - Build **one merged prototype** combining the chosen qualities and move the three source options to `archive/`.
   - Treat the merge as a fresh design, not a collage: re-verify symmetry, visual hierarchy, and the one-purpose rule (`philosophy-and-laws.md` §1D) before presenting it.

**Approval belongs to the user alone.** Never move a draft to `final/` without explicit user approval.

---

## 4. Reviews, Minor Fixes and Refinements

New UI and feel decisions run `tori-design` `Wireframe` mode. Everything else gets 0 options:

- **UI review (audit, score, critique):** hand off to `tori-review` (design playbook), 0 options.
- **Minor fix, bug fix or polish (spacing fix, colour step, copy line, single control, unslop):** edit app source directly with `tori-design` loaded, 0 options.
- **Refinement (after a pick, or on shipped UI):** edit directly; build **at most 1 prototype** showing what changed, and **only when the user explicitly asks for a prototype**.

---

## 5. Habits That Hold

- **Explore three real bets:** give every option a distinct structural or experiential hypothesis rather than subtle tweaks of one layout.
- **Keep every option shippable:** pass every `tori-design` gate on all three options before showing them so the user judges direction, never broken craft.
- **State each bet in one line:** write `"this option bets that ___"` in the option caption so the trade-off reads in seconds.
- **Edit minor changes in place:** reserve prototypes for new designs, feel decisions, and explicitly requested refinements.
- **Wait for explicit approval:** keep drafts in `drafts/` until the user says to promote to `final/`.
