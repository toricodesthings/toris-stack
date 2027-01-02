# Implement

Input: an approved plan (follow its repo's `developer-docs/updates/AGENTS.md` Building section; this file does not restate it), or a small change whose shape is already known. You build it yourself; no worker does.

1. **Route every step before the first edit.** The prompt may say only `implement 3.1.0`, so read the whole plan and match each step's files and wording to the rows below. Plans rarely name a skill, and a step can match several rows. Open every match in one call, and write each step into the task list with its routes, such as `3. Week view drag: UI, TypeScript`.

   | The step changes | Read first | Before you tick it |
   | --- | --- | --- |
   | **UI:** anything a user sees or touches (screen, component, style, layout, copy, icon, motion, gesture), even inside a feature or data step | `<tori-design>/SKILL.md`, then the files its §1 names for this step | its §2 gates pass |
   | **TypeScript:** `.ts` or `.tsx` | the `typescript-best-practices` skill | the type check passes |
   | **Bug:** something that is wrong today | [`fix.md`](./fix.md) | red, then green |
   | **Structure:** same behavior, new shape | [`refine.md`](./refine.md) | the pin still holds |
   | **Speed:** a time, size or frame target | [`perf.md`](./perf.md) | before and after numbers |
   | **Repo:** folders, `developer-docs/`, skills, lint or CI | `<tori-repo>/SKILL.md` | its scan passes |
   | **Writing:** `AGENTS.md`, `README.md`, `SKILL.md` or a guide | `<tori-agents-writing>/SKILL.md` | its checks pass |

   A row lends the step its method; the plan still sets the order, review and push. When a step turns out to touch a row you did not list, open that row then. After a context reset, open the current step's routes again.
2. For a UI step, match `tori-design`'s Mode & Scope Gate against the step, not the prompt. A look the plan spells out, or an approved option under `developer-docs/design/`, is already decided: build it with 0 options. An approved option is source code, not a picture: run the repo's `wireframe:move` and never retype it (`<tori-design>/references/kit-architecture.md` §6), then build the data, the backend and the cases its samples skipped: long text, empty, errors, keyboard focus and reduced motion. A brand-new screen with neither goes to its Wireframe mode; build every step that does not wait on the pick first.
3. Trace the subsystem and name the data shapes and the organizing structure before writing logic (`Foundational Thinking`, `Model the Domain`, `Type System Discipline`).
4. Build and check one unit at a time (`Sequence Verifiable Units`), and commit each unit as it lands.
5. When a unit improves a shared primitive, port the improvement to every consumer in the same step.
6. Record each open choice as `Assumed: …` and keep going (`Never Block on the Human`).
7. With a plan, its Building section sets the review and ship order. Its build review is one fresh worker, briefed per `SKILL.md` §5, whose first line also names the review playbooks your routes call for: `<tori-review>/playbooks/code.md` always, plus `qa.md` and `design.md` there for a UI step. Fix its findings yourself, per [`proof.md`](./proof.md) step 5. Without a plan, run [`proof.md`](./proof.md) and push per `SKILL.md` §4 after it returns `VERIFIED`.

**Reply:** what was built, the routes each plan step took, the choices made and why, the assumptions recorded, and the review or proof verdict with each finding fixed, dismissed on evidence, or open.
