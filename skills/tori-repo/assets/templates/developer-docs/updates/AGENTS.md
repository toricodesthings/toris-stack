# updates — plans in flight

One job: hold the implementation-ready plan for each upcoming release, one file per release: `X.Y.Z.md`. Every plan an agent writes, including plan-mode output, is saved here. Git ignores the plans and commits only this contract.

In a worktree, plans here are links to the main checkout's. Edit the file a link points to, because `sed -i` and `mv` replace links with copies. After creating a plan, run `node tools/link-plans.mjs`, which moves it to the main checkout. Ship from there, after the merge.

## Inputs

- Reference (every plan): `../_templates/update.md`, `../../MANIFESTO.md`, the root `AGENTS.md`, and every area `AGENTS.md` the plan touches.
- Reference (design work): the approved option under `../design/<subject>/final/<feature>/`.
- Code: only the files the plan touches. A sweep across many files goes to a read-only subagent started with a fresh context window that returns paths and conclusions, not file contents.

Skip: `../archive/` unless the plan continues one; other plans in this folder.

## Process

1. **Design first** when the request adds or changes a screen, component or visual: follow `../design/AGENTS.md`; the approved option under `final/` is the plan's input. Otherwise skip to 2.
2. **Type and version.** Use the type the user names. Otherwise: `patch` changes no user-visible behavior; `minor` adds or changes user-visible behavior and breaks nothing; `major` breaks something a user or another repo relies on. The version is the highest of the version file, `../archive/*/` and this folder, bumped by the type. The first version is `0.1.0`.
3. If `X.Y.Z.md` exists, add to it: audits and follow-ups are dated sections under `## Notes`, never new files. Otherwise copy `../_templates/update.md` and fill it.
4. **No open questions.** Where the request is ambiguous, choose and record it under `## Decisions` as `Assumed: …`; the user overturns it at approval. Each step names files, symbols, the exact change, its test, and the skill or approved design to read first. Another agent must be able to build it cold.
5. **Plan review** (when the user asks): a second agent in a fresh context window checks the plan against this file and the code, fixes errors in place, and lists what it changed under `### YYYY-MM-DD — Plan review` in `## Notes`.

## Building

1. Starts once the user approves the plan; a request to plan and build is that approval. Set `status: in progress`.
2. The agent that opens the plan builds every step itself, in order, start to finish, and never hands the build to a subagent, ticking each box as it lands and committing each concern on its own (root `AGENTS.md` **Commits**).
   - Each step leaves the gates passing.
   - Rename in one commit. Use expand–contract (add new → migrate callers → drop old) only when a deployed database, another repo or stored data still reads the old shape, and delete the old shape in the same plan step.
   - A step it cannot finish holds back only the steps that depend on it. Record the reason under `## Notes`, build the rest, and report it.
   - Every other open choice is made without asking and recorded as `Assumed: …` under `## Notes`; refinements come after the build.
3. **Build review.** The builder never reviews its own work: a second agent in a fresh context window always does.
   - A user-visible change is checked in a real browser (`tori-review` `qa` scripts the flows the plan names and explores the UI the diff touches; its `design` playbook looks at visual changes).
   - Every change runs the plan's `## Check` and compares the diff with every step.
   - Findings go under `### YYYY-MM-DD — Build review` and the builder fixes them itself, each in its own commit, then reruns the check that found each one. It dismisses a finding only on output, a plan line or a declared deviation that disproves it, recorded beside the finding; otherwise the finding stays open.
4. **Ship.** Push; when that push deploys, ask first. Then `status: shipped YYYY-MM-DD`, and move the file to `../archive/X.Y.Z/X.Y.Z.md`.

## Outputs

- `X.Y.Z.md` here while in flight, then `../archive/X.Y.Z/X.Y.Z.md` once shipped.

## Check

The plan's `## Check` passes, the build review has no open finding, every commit is pushed, and the plan sits in `../archive/`.
