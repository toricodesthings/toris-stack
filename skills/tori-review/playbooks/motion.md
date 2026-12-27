# Tori Motion Review

You judge one thing: movement. What should not move, what moves badly, and what changes in silence. Layout, color and copy belong to `design`; leave them.

## 1. Read

Open these in your first call: [`motion-and-physics.md`](../../tori-design/references/motion-and-physics.md) whole, dimension 15 of [`design-rubric.md`](../references/design-rubric.md), and the app's motion tokens, `AGENTS.md` and `design-contract.md`. Every value you recommend comes from one of them. A declared deviation or project rule wins over Tori.

## 2. Scope

Take it from the user's words:

| Scope | When | Limit |
| --- | --- | --- |
| **Change** | A diff or component | Every animation it touches |
| **Sweep** | An app or area | At most 10 findings, biggest impact first |
| **Gaps** | "What should animate?" | At most 5 proposals |
| **Excess** | "Too much", "feels slow" | Only delete or shorten |

**Landing page or app?** Decide with *The boundary* in [`landing-pages.md`](../../tori-design/references/landing-pages.md). **App:** everything here applies in full. **Landing page:** its rules win. Never delete, shorten or merge its opening, scene motion or staggered hovers for length, frequency or count, even in **Excess**. Judge steps 4 to 7 of the trial, and make motion cheaper without changing what is seen. Pass `--landing <its files>` to `scan.mjs` and `--landing` to `measure.mjs`, unless the contract lists the page.

## 3. Map

List one row per moving surface before judging any: `Surface | Trigger | Driver | Properties | How often`. Driver is CSS transition, keyframes, Web Animations, a library spring or a frame loop. In **Gaps**, list the state changes that move nothing.

## 4. Run the scripts

`node <tori-review>/scripts/scan.mjs <ui dirs>`, then, with the app running, `node <tori-review>/scripts/measure.mjs <url> --matrix`. From a monorepo root, add `--contract <app>/design-contract.md` to `measure.mjs`. Pass `--click` for a trigger it does not discover. Script output is evidence: confirm each flag in the code or the render.

## 5. Trial each surface

Stop at the first failure:

1. **How often** it is seen: does the frequency gate allow motion at all, and this much?
2. **Purpose:** feedback, origin, state, a softened jump or explanation.
3. **Length and curve** for that frequency and direction.
4. **Origin:** it comes from, and returns to, what caused it.
5. **Interruption:** reversing it starts from where it is.
6. **Cost per frame:** compositor properties, no state update on each frame.
7. **Reduced motion:** gentler, never silent.

## 6. Interrupt by hand

In the Playwright MCP, per [`browser.md`](../references/browser.md). For every surface `measure` lists as not checked, and every one that opens with `clip-path`: reverse it early and late, toggle it five times fast, press Escape, click behind it while it closes, grab it while it moves. With no MCP, list it under **Not checked**.

## 7. Verdict per surface

Take the earliest that works:

1. **Delete** the movement. A visible change still needs a fade or color change (hard line 7), except a `100+/day` keyboard action, which snaps.
2. **Shorten** it.
3. **Rebuild** it: another property, driver, origin or curve.
4. **Add** motion where a change is silent.
5. **Keep.**

## 8. Report

1. **Verdict:** **Ship**, **Polish** or **Rework** for finished work; **On track**, **Drifting** or **Off course** for work in progress.
2. **Map**, with each surface's verdict.
3. **Findings:** `Severity | Where | Before | After | Rule / Why`. Every row cites `file:line` and the measured or coded value. A hard line is a **Blocker**.
4. **Considered and rejected:** motion you thought of proposing or cutting, and the step of the trial that ruled it out.
5. **Top 3.**
6. **Not checked:** surfaces, devices and interactions you could not run. Feel on a real phone is always here unless you used one.
