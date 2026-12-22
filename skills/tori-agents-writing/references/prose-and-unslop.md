# Prose, Diátaxis & Unslop Reference

Read this when writing or reviewing a `README.md`, guide, RFC, PR description or commit message, or running an AI-slop pass. The sentence rules in `../SKILL.md` section 4 apply here too.

---

## 1. Diátaxis Modes

Pick one mode per standalone doc (tutorial, how-to, reference or explanation). In a composite doc (`README.md`, a dual-audience plan), keep each mode in its own section, and keep explanation out of steps and agent rules.

---

## 2. Human Prose & Global English Checklist

- Address the reader as `you`, in present tense, with sentence-case headings and serial commas.
- Write `or` and `and` instead of slashes, spell out arrows, and keep `the`, `a` and `that` when dropping them forces a reread.
- Verify any count, table or tree at commit time and name the command that regenerates it.

---

## 3. PR Descriptions & Commit Messages

A reviewer learns what changed, why and how it was verified in under a minute. Link logs, SHA lists and benchmark dumps instead of pasting them.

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
