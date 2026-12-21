# Skill Mechanics

Read this when writing or editing a `SKILL.md`, tuning triggers, setting manual-only switches, or deciding whether to split a skill. Where skill folders live and how they are linked is in `tori-repo/references/conventions.md` convention 8.

---

## 1. Who Starts It

- **Model-invoked:** the agent loads it when a task matches its `description`. That description sits in every session's prompt, so keep it at 400 chars or fewer. `when_to_use` is read only by Claude Code, so it never holds the only trigger.
- **Manual-only:** the user starts it by name. Use it for heavy audits, destructive work, or workflows the user should choose. It needs all three switches, because each harness reads a different one:
  1. `disable-model-invocation: true` in the `SKILL.md` frontmatter (Claude Code).
  2. `agents/openai.yaml` with `policy: { allow_implicit_invocation: false }` (Codex).
  3. A `description` that opens with `"Manual only: use it only when the user asks for <name> by name."` and lists no auto-trigger phrases (Gemini CLI, Antigravity).

**Write the description** in the third person. Say what the skill does and when to use it, with the words a user would type. Name near misses it is not for.

---

## 2. Works in Every Harness

- **Frontmatter:** valid YAML between `---` lines, with unique keys. Quote any one-line value that contains `: ` or starts with a YAML symbol, or use `>-`.
- **Name:** identical to the folder name: `a-z`, `0-9` and single hyphens, 64 chars or fewer, without `claude` or `anthropic`.
- **Description:** 1 to 1,024 chars, no XML tags.
- **Skill names are bare:** write `Load the <name> skill` or `` `<name>` ``, never one harness's slash or dollar syntax, and never "call the Skill tool".
- **Manual-only siblings are read by path.** A router or specialist reads the sibling's `SKILL.md` or `references/*.md` as a file and passes absolute paths to workers. It never starts the sibling through a skill tool. A model-invoked skill may only mention a manual-only one to the user.
- **Paths:** use forward slashes. A Markdown link is relative to the file it sits in. A command or a worker brief uses a placeholder such as `<tori-repo>`, and `SKILL.md` says once that it means the skill's absolute folder path, because agents run commands from the user's repo.
- **User input:** write *"what the user wrote with the request"* and mention `$ARGUMENTS` only as the Claude Code fallback. Only `SKILL.md` receives it.
- **Say that running the skill asks for its subagents.** Some harnesses tell agents never to start one unless the user asks, and the skill then drops its fresh reviewer without failing.
- **Optional tools need a fallback.** Say what to do with no subagent tool, no browser MCP or no installed sibling. The fallback reports the gap; it never reports a pass.
- **MCP tools:** name the server beside the tool, because harnesses prefix tool names differently.
- **Reviews and sweeps** start in a fresh context, so the builder's assumptions do not leak in.

---

## 3. Files in a Skill

- `SKILL.md` stays within 500 lines and routes. Detail goes in `references/`, `playbooks/` or `principles/`.
- Every support file is named in `SKILL.md`, because agents skim files they reach only through another file.
- A support file over 100 lines opens with a `## Contents` list, so a partial read still shows what is there.
- `scan.mjs` in `tori-repo` checks the three rules above and the switches in section 1.
- A check that a script can make ships as a script with a real exit code. Say whether the agent runs it or reads it, and what it needs installed.
- Test a changed skill on a real task, in a fresh session, with the smallest model you expect to run it.

---

## 4. Splitting & Routers

- Split a model-invoked skill only when the second half has its own trigger. Topics that always load together stay one skill with `references/`.
- A **router** is one manual-only skill that owns a domain. Its `SKILL.md` holds a table of `playbooks/<name>.md` rows with a "Route when" column. It reads the row that matches, or gives it to a fresh worker, so the playbooks never appear as separate skills.
- Two manual-only skills that share a checklist both read one reference file.

Toris Stack has three routers (`tori-dev` for engineering, `tori-design` for UI/UX, `tori-review` for reviews) and two leaves they read by path (`tori-repo`, `tori-agents-writing`).
