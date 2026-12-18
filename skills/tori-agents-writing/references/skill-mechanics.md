# Skill Mechanics

Read this when authoring or editing a `SKILL.md`, tuning triggers, configuring manual-only switches, or deciding whether to split a skill. For `.agents/skills/` directory layout, symlinks, and `[skills]` scan checks, see `tori-repo/references/conventions.md` convention 8.

---

## 1. Invocation Choice

Every skill is either **model-invoked** (loaded automatically when a task matches its `description`) or **user-invoked** (manual-only, triggered only when the user asks for it by name).

- **Model-invoked:** pays permanent context load in every session because its `description` sits in the system prompt. Keep `description` standalone, compact (≤ 400 chars in Tori skills), and structured around distinct trigger branches. `when_to_use` is read only by Claude Code: it may add extra user phrases, never the sole trigger.
- **User-invoked (manual-only):** use for heavy audits, destructive operations, or workflows the user explicitly initiates. Requires all **three** cross-harness switches in sync:
  1. `disable-model-invocation: true` in `SKILL.md` frontmatter (Claude Code).
  2. `agents/openai.yaml` with `policy: { allow_implicit_invocation: false }` (Codex).
  3. `description` opening with `"Manual only: use it only when the user asks for <name> by name."` and stripped of auto-trigger phrase lists (Gemini CLI, Antigravity).
- **Shared reference between user-invoked skills:** if two manual-only skills share a rubric or checklist, store it in a plain external reference file (`references/*.md`) that both read directly instead of cross-invoking another manual skill.

---

## 2. Harness-Agnostic Authoring

Write every skill against the open standard so it works identically in Claude Code, Codex, Gemini CLI, and Antigravity:

- **Valid YAML frontmatter:** wrap in `---` delimiters with unique keys. Quote any single-line scalar containing `: ` or leading YAML indicator characters (`[`, `{`, `*`, `&`, `!`, `%`, `@`, `` ` ``), or use a folded block scalar (`>-`). Keep `name` identical to the folder name (`a-z`, `0-9`, single hyphens, ≤ 64 chars).
- **Bare skill names:** refer to other skills as `Load the <name> skill` or bare `` `<name>` ``. Never hardcode one harness's slash/dollar syntax or Claude-only `"Call the Skill tool"`.
- **Never auto-invoke a manual-only skill:** a model-invoked skill may mention a manual-only skill to the user or read its reference file directly, never instruct the agent to invoke it automatically.
- **Path-based sibling reads:** a manual-only router or skill may read a manual-only sibling's `SKILL.md` or `references/*.md` directly by file path (`<tori-design>/SKILL.md`) and pass absolute sibling paths to fresh workers, never invoking it through a harness skill tool.
- **Guard arguments:** only Claude Code substitutes `$ARGUMENTS`. Always phrase target inputs as *"what the user wrote with the request"* and only mention `$ARGUMENTS` parenthetically as the Claude Code fallback.
- **Fresh context windows:** when a skill dispatches a review or read-only sweep to a subagent, specify starting it in a fresh context window so prior build assumptions do not bleed into the review.

---

## 3. Splitting by Invocation & Router Skills

Split a model-invoked skill into two only when the second skill has an **independent trigger word** or **cross-skill reach** that justifies its permanent description tax. If two topics always trigger together, keep one skill with disclosed `references/*.md`.

When a workspace accumulates many user-invoked skills, use a lightweight **router skill** to index them by task and hint which skill name the user can run, never auto-firing manual-only skills behind the user's back. A manual-only router may instead own its domains as `playbooks/*.md` and dispatch one fresh-context subagent per domain that reads its playbook by path (as `tori-review` does), so the domains never appear as separate top-level skills.

Toris Stack pairs three manual-only front doors (`tori-dev` for engineering, `tori-design` for UI/UX, `tori-review` for reviews) with manual-only leaves the front doors read by path (`tori-repo`, `tori-agents-writing`).
