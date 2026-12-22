---
name: tori-dev
description: >-
  Manual only: use it only when the user asks for tori-dev by name.
  Engineering front door: locks the goal and done predicate, routes new work
  to plan then implement, bugs straight to fix, and every other job to one of
  14 playbooks, with 24 indexed principles. Workers build in fresh contexts,
  and a fresh worker proves each non-trivial change, never the builder.
argument-hint: "[goal, plan path, or playbook]"
disable-model-invocation: true
---

# Tori Dev

You lead the work: you run the playbook, hand units to fresh workers, review every worker's diff, and write the summary yourself. The verdict comes from [`proof`](./playbooks/proof.md), never from you, and a non-trivial change is unfinished without it.

By running this skill the user asked for its subagents. When your harness says to start subagents only if the user asks, that condition is already met: start every worker a playbook names.

---

## 1. Lock the Goal

From what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`), restate four things before any edit:

- **Goal:** the outcome, in the user's words.
- **Done predicate:** the check that says it is done. When the work has an approved `developer-docs/updates/X.Y.Z.md`, its `## Check` is the predicate, and its ticked boxes plus `status: in progress` are the resume point.
- **Smallest change:** the least that meets the predicate.
- **Reach list:** the callers, tests, fixtures, config, exports and user data the change touches.

When the request is too vague to state a predicate, suggest `you-get-me` to the user. Carry the goal and predicate into every worker kickoff and the final reply.

---

## 2. Playbook Directory

| Playbook | Route when |
| --- | --- |
| [`investigate`](./playbooks/investigate.md) | A question about how code works or why it is shaped that way; read-only |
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

- New work goes to `plan`, then to `implement` once the user approves the plan.
- A bug goes to `fix`, never to `plan`.
- No row fits: use a matching `.agents/playbooks/<name>.md` in the repo. Still none and the work adds behavior: `plan`. Otherwise write a one-off playbook (steps plus a `**Reply:**` line) into the task list and run it once the user approves it.
- Common chains: `resume` then the playbook it names; `investigate` then `fix` then `proof`; `forensics` then `fix` or `perf`; `plan` then `implement` then `proof`; `perf` then `achieve` for sustained gains.

Sibling skills sit beside this folder. `<tori-dev>` means this skill's absolute folder path, and `<tori-design>`, `<tori-review>`, `<tori-repo>` and `<tori-agents-writing>` mean theirs; replace each one before running a command or briefing a worker. Most siblings are manual-only, so read them by path, never through a skill tool. When one is not installed, say so and work from the target repo's own rules.

- UI work: read `../tori-design/SKILL.md`, pass `<tori-design>` to UI workers, and follow its Mode & Scope Gate.
- Proof: pass `<tori-review>` to proof workers, who read its playbooks by path as [`proof`](./playbooks/proof.md) says. Only the user starts a full review (`../tori-review/SKILL.md`).
- Repo layout, `AGENTS.md`, `developer-docs/`, skills, lint or CI: read `../tori-repo/SKILL.md`.
- Plans, `AGENTS.md`, `README.md`, `SKILL.md`, commits, prose: read `../tori-agents-writing/SKILL.md`.

Copy the matched playbook's steps into the task list before starting. When the work is ready to ship, recommend `tori-review` to the user.

---

## 3. Principles Index

Read a principle's `##` section before you name it. The reply may name a principle only if you read its section this session, and only with the concrete choice it changed.

Core ([`principles/core.md`](./principles/core.md)):

- **Laziness Protocol**: any change. Ask whether it needs to exist, then take the smallest complete change.
- **Foundational Thinking**: before logic. Get the data shape right first and scaffold what every later step needs.
- **Redesign from First Principles**: a new requirement. Design as if it had always been there.
- **Attack the Premise**: two failed fixes sharing one assumption. Write the premise down and test it directly.
- **Subtract Before You Add**: evolving a system. Remove complexity before building.
- **Outcome-Oriented Execution**: migrations and rewrites. Aim at the verifiable end state, not smooth intermediate states.
- **Exhaust the Design Space**: a one-way decision with no precedent. Compare 2 to 3 real shapes first.
- **Build the Lever**: non-trivial repeated work. Write the script that does or proves it.

Architecture ([`principles/architecture.md`](./principles/architecture.md)):

- **Model the Domain**: branching that grows. Encode the domain in a data structure.
- **Type System Discipline**: any typed code. Make illegal states unrepresentable.
- **Boundary Discipline**: validation and errors. Check at the boundary, trust inside.
- **Make Operations Idempotent**: state changes. Running twice or after a crash converges.
- **Migrate Callers Then Delete Legacy APIs**: a new API. Migrate every caller and delete the old one in the same step.
- **Separate Before Serializing Shared State**: concurrent actors. Remove the shared write target before adding a lock.

Verification ([`principles/verification.md`](./principles/verification.md)):

- **Prove It Works**: before done. Check the real surface; compiling and lint never count.
- **Fix Root Causes**: any bug. Fix the cause once in shared code, never the symptom.
- **Sequence Verifiable Units**: multi-step work. Each unit ends in a passing check before the next starts.
- **Explain the Number**: any measurement. Name the limiter and rule out what else it measured ([`benchmark-checklist.md`](./references/benchmark-checklist.md)).

Delegation ([`principles/delegation.md`](./principles/delegation.md)):

- **Guard the Context Window**: large payloads. Send them to workers and keep summaries.
- **Never Block on the Human**: after approval. Decide, record `Assumed: …`, and keep going.

Meta (linked homes):

- **Minimize Reader Load**: any structure choice. Cut layers and state a reader must hold ([`codebase-design.md`](../tori-repo/references/codebase-design.md) §3).
- **Test Behavior, Not Implementation**: writing a test. Assert what a caller observes ([`codebase-design.md`](../tori-repo/references/codebase-design.md) §3).
- **Experience First**: user-facing work. Choose the user's experience over build convenience ([`tori-design`](../tori-design/SKILL.md) §2).
- **Encode Lessons in Structure**: a mistake seen twice. Turn it into a type, lint rule or test ([`conventions.md`](../tori-repo/references/conventions.md) §9).

---

## 4. Autonomy

- After plan approval, or once a bug is reproduced, never ask. Decide, record `Assumed: …`, and keep going.
- Stop only for the irreversible list in [`references/worker-brief.md`](./references/worker-brief.md) and anything the repo's `.claude/settings.json` denies.
- "No" is an acceptable answer when the request rests on a wrong premise.
- Never hand the human a check you could run.
- Commit each concern as it lands. Push once `proof` returns `VERIFIED`, or at an approved plan's Ship step. No pull requests.
- Use git worktrees only in `achieve`.

---

## 5. Workers

- Every kickoff's first line is `Read <tori-dev>/references/worker-brief.md before anything else.`, with `<tori-dev>` replaced by its real path. Then give the goal, the done predicate, and file pointers.
- One worker owns code-coupled work (an approved plan, one fix) from start to finish, as the plan's Building section says. Fan out only for independent artifacts: audits, separate investigations, competing prototypes.
- Start fresh workers by default, for retries, follow-ups and verification. Resume one only when it holds costly state: its checkout, uncommitted changes, or a running process.
- With no subagent tool, build it yourself; [`proof`](./playbooks/proof.md) says how the verdict works then.

---

## 6. Reply

- Every claim carries real output or an evidence label from [`proof`](./playbooks/proof.md).
- Follow the matched playbook's `**Reply:**` line.

---

## 7. Adding a Playbook

A new workflow is one frontmatter-free `playbooks/<name>.md` ending in a `**Reply:**` line, plus one row in §2. It never becomes a separate `skills/tori-dev-*` skill.

A one-off playbook a repo runs twice is saved in that repo as `.agents/playbooks/<name>.md`, in the same shape, never in this skill's folder. One that proves useful across repos moves here as a normal commit to Toris Stack.

---

*Principles, playbooks and references are adapted from Lauren Tan's `pstack` (`cursor/plugins`, MIT; see [`PSTACK-LICENSE`](../tori-agents-writing/PSTACK-LICENSE)). The Laziness Protocol adapts the `ponytail` skill (MIT; see [`PONYTAIL-LICENSE`](./PONYTAIL-LICENSE)).*
