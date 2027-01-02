# Option Protocol

Read this when planning the three design directions or handling the user's feedback on them.

---

## 1. New Design = 3 Options, 3 Directions

A new screen, a new flow, a new major component with no precedent, or a feel decision starts with **exactly 3 wireframe options** in **3 different design directions**.

Everything else follows the Mode & Scope Gate in [`../SKILL.md`](../SKILL.md): a UI review, a bug fix, a minor fix, polish and a refinement get 0 options.

- All three options obey every rule in `tori-design` and the repo's `design-contract.md`.
- Together they cover the workable directions. Skip a fourth option and a "safe default" filler.
- When the user names a number, build that number. "A wireframe" of something that already has a precedent means one.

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

Hold every option to these:
- **Different, or replaced:** when two options could share one bet, or differ only in copy or color, rebuild one. Check again after building, because options drift together.
- **Say the cost:** each caption adds when the option is right and what it costs.
- **One piece at a time:** when the request spans several, take the one that matters most and list the rest.
- **Everything shown works:** no dead control, no "imagine this part".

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

## 3. Pick, Merge, Polish, Final OK

The user decides twice, and nothing in between waits. Folder paths, stage moves, and numbering mechanics live in the repo's `developer-docs/design/AGENTS.md` (see [`tori-repo`](../../tori-repo/assets/templates/developer-docs/design/AGENTS.md)).

1. **The user picks one**, and may name parts to keep from the others. When they reject them all, move them to `archive/` and build **three new options** under the new guidance; numbers continue (`04`, `05`, `06`) and archived ones are never reused.
2. **Merge:** build one design on the pick's structure and add the best parts of the others, plus any the user named. A part joins only when it fits the pick's direction and the design contract. With none worth taking, polish the pick as it is. Move all the source options to `archive/` once the merge exists.
3. **Polish:** treat it as a fresh design, never a collage. Run the [`rework.md`](./rework.md) §3 passes, check symmetry, hierarchy and the one-purpose rule (`philosophy-and-laws.md` §1D), then every gate.
4. **The user gives the final OK** or says what to change. Make the changes and show the result again. Combine only files in `view/` and `shared/`, so the result still moves. What the OK starts is step 9 of [`wireframe-workflow.md`](./wireframe-workflow.md).
