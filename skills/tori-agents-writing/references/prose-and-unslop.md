# Prose, Diátaxis & Unslop Reference

Read this when writing or reviewing `README.md`, guides, tutorials, how-tos, RFCs, PR descriptions, commit messages, or running an AI-slop editing pass. Core agent rules and always-on sentence clarity live in `../SKILL.md`.

---

## 1. Diátaxis Mode Contracts

Pick one mode per standalone doc and hold its boundaries:

- **Tutorial (learning):** guide a beginner to a working result. Give every step a visible output to verify. Keep explanations to one clause plus a link to an Explanation doc.
- **How-to (task):** name the doc after the goal (`Configure TLS for webhooks`). Assume baseline competence. Write action steps only; allow branch forks where setups diverge.
- **Reference (information):** stay dry, exact, and complete. Mirror the API, CLI, or config structure. Keep tutorials and rationale in separate docs.
- **Explanation (understanding):** cover one bounded topic. Record decisions, constraints, trade-offs, and rejected alternatives. This is the only mode for opinion and comparison.

**Composite docs (`README.md`, dual-audience plans):** separate modes strictly by section (hook, quickstart how-to, layout reference; or explanation layer above executable steps). Keep explanation out of steps and agent rules.

---

## 2. Human Prose & Global English Checklist

- **Reader and tense:** address the reader as `you` in present tense (`Run the build`, `The server returns 200`). Write direct steps; drop `please`, `simply`, `easy`, and `quickly`.
- **Openings and links:** state the point immediately; drop pre-announcing (`In this section, we will...`) and vary consecutive sentence openings. Write descriptive link text (`Read the migration guide`; drop `click here`).
- **Headings and lists:** use sentence-case headings with one H1 and no skipped levels. Use numbered lists for sequences and bullets for sets, each introduced by a complete sentence ending in a colon with parallel items.
- **Inline formatting:** put code, symbols, paths, and commands in `code font`, and UI labels in **bold**. Use serial commas (`a, b, and c`).
- **Global English clarity:** name exact items instead of `etc.`; write `or` and `and` instead of slashes (`read/write`); pick singular or plural instead of `(s)`. Spell out arrows and Latin abbreviations (`for example`, `that is`, `versus`; drop `e.g.`, `i.e.`, `vs.`) in running human prose. Repeat articles (`the`, `a`, `an`) in a series when omitting them blurs scope.
- **Code snippets and generated facts:** match the repo's formatter in code blocks. When a human doc cites a count, table, or tree, verify it at commit time and name its regenerating command. Never cache trees or counts in `AGENTS.md`.

---

## 3. PR Descriptions & Commit Messages

Apply every layer of `SKILL.md` and this reference except Diátaxis mode separation:

- **Sub-1-minute briefing:** write the PR body so a reviewer grasps what changed, why, and how it was verified in under a minute.
- **Link bulk artifacts:** link swarm logs, commit SHA lists, benchmark dumps, and metric tables instead of pasting them.

---

## 4. Unslop Editing Pass

Run this pass before shipping human-facing docs, PRs, or announcements. Rewrite every match toward its concrete target.

### Vocabulary & Hype
`scripts/unslop.mjs` reads the **Banned** column of this table, so a term added here is checked everywhere.

| Category | Banned | Target |
| --- | --- | --- |
| Plain words | `utilize`, `leverage`, `commence`, `demonstrate`, `facilitate` | `use`, `start`, `show`, `help` |
| Direct verbs | `serves as`, `stands as`, `boasts` | `is`, `has`, `runs` |
| AI tell-words | `additionally`, `crucial`, `delve`, `enhance`, `foster`, `landscape`, `pivotal`, `showcase`, `testament`, `underscore`, `vibrant` | the specific fact the word hides |
| Buzz-nouns | `substrate`, `wedge`, `nexus`, `paradigm`, `ratchet`, `north star`, `flywheel` | a concrete noun |
| Filler adverbs | `actually`, `basically`, `literally`, `really`, `truly`, `seamlessly` | a precise verb (`fails`, `cuts`, `blocks`) |
| Throat-clearing | `in order to`, `it is important to note that`, `at the end of the day` | `to`, or delete |
| Chatbot openers and closers | `Sure!`, `Great question`, `Hope this helps`, `I hope this helps` | start and end with substance |
| Vague attribution | `experts say`, `studies show` | the named doc, benchmark or person |
| Direct-address filler | `please`, `simply`, `easy`, `quickly`, `could potentially` | a direct step, or delete |
| Pre-announcing | `In this section, we will` | state the point |
| Vague links and lists | `click here`, `etc.` | descriptive link text, or the named items |
| Latin shorthand | `e.g.`, `i.e.`, `vs.`, `(s)` | `for example`, `that is`, `versus`, singular or plural |

- **Judgment the table can't catch:** `features` used as a verb, `vector` outside maths, and abstract nouns standing in for a mechanism. Keep real repo domain terms (`primitive`, `harness`, `surface`) when naming system concepts.
- **Mechanisms and numbers:** state what the code does or measure its effect (`cuts cold start by 120ms`; drop `feels snappy`). Delete generic sentences reusable in any project.

### Sentence & Clause Hygiene
- **Cut trailing `-ing` filler:** split or delete tacked-on participle clauses (`..., ensuring reliability`).
- **State points directly:** write the claim straight; drop `not just X, but Y` framing.
- **Real scales and counts:** use `from X to Y` only on genuine scales; list exact items and drop padded rule-of-three triplets.
- **Literal phrasing:** state what happens directly; drop metaphors, aphorisms, and personified code. Keep full articles and verbs in human prose.

### Punctuation & Formatting Tells
- **Periods and commas in running prose:** split thoughts with periods and commas; drop em-dash interruptions, en-dash joins, and parenthetical asides in narrative sentences. **Tori exemptions:** keep `# <path> — <job>` H1 headings, `**Key:**` prefixes in `AGENTS.md`, and numeric ranges (`1–2`, `20–25`).
- **Colons and bold labels:** reserve colons for lists, examples, or explicit `Key:` rules. Make bold lead-ins add new information; drop bold labels that restate their line.
- **Restrained emphasis:** bold only words or UI labels needing contrast; leave proper nouns and acronyms unbolded.
- **Clean ASCII:** use straight quotes (`"`, `'`) and zero decorative emojis. `unslop.mjs` checks these and the dashes above.

### Tone & Filler
- **Start with substance:** drop sycophantic praise as well as the openers and closers in the table.
- **Bounded hedging:** cap genuine uncertainty at `may`; drop stacked hedges (`could potentially possibly`).
- **Concrete endings:** close with exact facts, commands, or next steps; drop generic wrap-up conclusions.
