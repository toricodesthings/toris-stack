---
name: tori-dev
description: >-
  Manual only: use it only when the user asks for tori-dev by name.
  Engineering front door: locks the goal and done predicate, routes new work
  to plan then implement, bugs straight to fix, and every other job to one of
  15 playbooks, with 24 indexed principles. Workers build in fresh contexts,
  and a fresh worker proves each non-trivial change, never the builder.
argument-hint: "[goal, plan path, or playbook]"
disable-model-invocation: true
---

# Tori Dev

You lead the work: you run the playbook, hand units to fresh workers, review every worker's diff, and write the summary yourself. The verdict comes from [`proof`](./playbooks/proof.md), never from you, and a non-trivial change is unfinished without it.

By running this skill the user asked for its subagents. When your harness says to start subagents only if the user asks, that condition is already met: start every worker a playbook names.

---

## 1. Lock the Goal

From what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`), settle four things before any edit:

- **Goal:** the outcome, in the user's words.
- **Done predicate:** the check that says it is done. When the work has an approved `developer-docs/updates/X.Y.Z.md`, its `## Check` is the predicate, and its ticked boxes plus `status: in progress` are the resume point.
- **Smallest change:** the least that meets the predicate.
- **Reach list:** the callers, tests, fixtures, config, exports and user data the change touches.

When the request is vague, write the likeliest goal as `Assumed: …` and go on. Suggest `you-get-me` only when nothing points at a goal. Carry the goal and predicate into every worker kickoff and the final reply.

---

## 2. Playbook Directory

| Playbook | Route when |
| --- | --- |
| [`investigate`](./playbooks/investigate.md) | A question the repo can answer: how code works or why it is shaped that way; read-only |
| [`research`](./playbooks/research.md) | A question only outside sources can answer: library or platform behavior, a known bug, a new or beta release |
| [`plan`](./playbooks/plan.md) | New work: a feature, a capability, anything that adds behavior |
| [`implement`](./playbooks/implement.md) | An approved plan, or a small change whose shape is already known |
| [`fix`](./playbooks/fix.md) | A bug, however large; it never gets a plan |
| [`refine`](./playbooks/refine.md) | Structure changes and behavior stays the same |
| [`perf`](./playbooks/perf.md) | A one-off speedup tied to a measurement |
| [`forensics`](./playbooks/forensics.md) | A failure or slowdown the source cannot explain; diagnose it from a live process or captured artifact |
| [`prototype`](./playbooks/prototype.md) | A non-UI fork to settle by running throwaway variants |
| [`harness`](./playbooks/harness.md) | Create or maintain the project's `verify-<app>` harness |
| [`proof`](./playbooks/proof.md) | The fresh-context verdict on one change |
| [`achieve`](./playbooks/achieve.md) | A measurable goal whose path is unknown and needs repeated attempts |
| [`correct`](./playbooks/correct.md) | Agents keep repeating a mistake, or the user corrected one this session; encode it |
| [`pause`](./playbooks/pause.md) | The user asks to stop cleanly so the work can resume later |
| [`resume`](./playbooks/resume.md) | Picking up work a prior agent or session left |

- New work goes to `plan`, then to `implement` once the user approves the plan. A request to plan and build is that approval. A bug goes to `fix`, never to `plan`.
- Your first call reads the matched playbook, even for a one-line change, plus [`proof`](./playbooks/proof.md) when you will edit code, and searches for the code the request points at. Open another playbook only when a step sends you there.
- No row fits: use a matching `.agents/playbooks/<name>.md` in the repo. Still none and the work adds behavior: `plan`. Otherwise write a one-off playbook (steps plus a `**Reply:**` line) into the task list, run it, and show its steps in the reply. A one-off the repo runs twice is saved there as `.agents/playbooks/<name>.md`.
- Common chains: `resume` then the playbook it names; `investigate` then `fix` then `proof`; `forensics` then `fix` or `perf`; `plan` then `implement` then `proof`; `perf` then `achieve` for sustained gains.

Sibling skills sit beside this folder. `<tori-dev>` means this skill's absolute folder path, and `<tori-design>`, `<tori-review>`, `<tori-repo>` and `<tori-agents-writing>` mean theirs; replace each one before running a command or briefing a worker. Most siblings are manual-only, so read them by path, never through a skill tool, and only when the change is theirs:

- UI work: `../tori-design/SKILL.md`. Pass `<tori-design>` to UI workers, and follow its Mode & Scope Gate.
- Repo layout, `developer-docs/`, skills, lint or CI: `../tori-repo/SKILL.md`.
- Writing a plan, `AGENTS.md`, `README.md` or `SKILL.md`: `../tori-agents-writing/SKILL.md`.
- Only the user starts a full review (`../tori-review/SKILL.md`): recommend it when the work is ready to ship.

When one is not installed, say so and work from the target repo's own rules.

---

## 3. Principles Index

A playbook names the principles it needs; the notes below say when the others apply. Read a principle's `##` section only when it applies (`grep -A 16 '^## <name>'`). The reply may name a principle only if you read its section this session, and only with the concrete choice it changed.

- [`core.md`](./principles/core.md): **Laziness Protocol** (any change), **Foundational Thinking** (new data shapes), **Redesign from First Principles** (a new requirement), **Attack the Premise** (two failed fixes share one assumption), **Subtract Before You Add** (evolving a system), **Outcome-Oriented Execution** (migrations, rewrites), **Exhaust the Design Space** (a one-way decision with no precedent), **Build the Lever** (repeated work worth a script).
- [`architecture.md`](./principles/architecture.md): **Model the Domain** (branching that grows), **Type System Discipline** (typed code), **Boundary Discipline** (validation, errors), **Make Operations Idempotent** (state changes), **Migrate Callers Then Delete Legacy APIs** (a new API), **Separate Before Serializing Shared State** (concurrent actors).
- [`verification.md`](./principles/verification.md): **Prove It Works** (before done), **Fix Root Causes** (any bug), **Sequence Verifiable Units** (multi-step work), **Explain the Number** (any measurement; [`benchmark-checklist.md`](./references/benchmark-checklist.md)).
- [`delegation.md`](./principles/delegation.md): **Guard the Context Window** (large payloads), **Never Block on the Human** (every run).
- [`codebase-design.md`](../tori-repo/references/codebase-design.md) §3: **Minimize Reader Load** (any structure choice), **Test Behavior, Not Implementation** (writing a test).
- [`rework.md`](../tori-design/references/rework.md) §2: **Experience First** (user-facing work beats build convenience).
- [`conventions.md`](../tori-repo/references/conventions.md) §9: **Encode Lessons in Structure** (a mistake seen twice becomes a type, lint rule or test).

---

## 4. Autonomy

- The root **Autonomy** rule applies from the first step: decide, record `Assumed: …`, and keep going. When a stop is due, first finish all the work that does not depend on it, then ask once with a recommended answer.
- A push that triggers a deploy is a deploy. The repo's `AGENTS.md` or CI files say whether it does.
- Stop only for the irreversible list in [`references/worker-brief.md`](./references/worker-brief.md) and anything the repo's `.claude/settings.json` denies. Workers read that file; open it yourself only before a step that deploys, deletes, force-pushes or messages someone.
- "No" is an acceptable answer when the request rests on a wrong premise.
- Never hand the human a check you could run.
- Commit each concern as it lands. Push once `proof` returns `VERIFIED`, or at an approved plan's Ship step, unless that push deploys. No pull requests.
- Use git worktrees only in `achieve`.
- **Spend few turns.** Every turn resends the whole context. Batch independent reads and commands into one call, run a gate once per change and pipe it through `tail`, and never reread what is already in your context.

---

## 5. Workers

- Every kickoff's first line is `Read <tori-dev>/references/worker-brief.md before anything else.`, with `<tori-dev>` replaced by its real path. Add every other file the worker needs to that line, so it opens them in one call. Then give the goal, the done predicate, file pointers, and the exact test and run commands that worked for you.
- One worker owns code-coupled work (an approved plan, one fix) from start to finish, as the plan's Building section says. Fan out only for independent artifacts: audits, separate investigations, competing prototypes.
- Do a small fix or change yourself; its only worker is the proof.
- Start fresh workers by default, for retries, follow-ups and verification. Resume one only when it holds costly state: its checkout, uncommitted changes, or a running process.
- With no subagent tool, build it yourself; [`proof`](./playbooks/proof.md) says how the verdict works then.

---

## 6. Reply

Follow the matched playbook's `**Reply:**` line. Every claim carries real output or an evidence label from [`proof`](./playbooks/proof.md), and each fact appears once.

---

*Principles, playbooks and references are adapted from Lauren Tan's `pstack` (`cursor/plugins`, MIT; see [`PSTACK-LICENSE`](../tori-agents-writing/PSTACK-LICENSE)). The `research`, `fix` and `forensics` playbooks adapt Matt Pocock's `research` and `diagnosing-bugs` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](../tori-agents-writing/POCOCK-LICENSE)). The Laziness Protocol adapts the `ponytail` skill (MIT; see [`PONYTAIL-LICENSE`](./PONYTAIL-LICENSE)).*
