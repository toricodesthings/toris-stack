# Interview

Settle what only the user can settle, in as few questions as possible. Zero is the normal number.

1. Sort every unknown:
   - **Fact:** the code, git history, tools or docs can answer it. Look it up and cite it.
   - **Standard:** sound practice already answers it (basic CRUD, database design, validation, naming), or it is quick to change later. Pick the usual answer, even when the user does not know it, and record it as `Assumed` with a short reason.
   - **Researchable:** you are unsure, but outside docs or established best practice can answer it. Follow [`research.md`](../../tori-dev/playbooks/research.md) (when `tori-dev` is not installed, check the docs yourself), pick what the sources support, and record it as `Assumed` with the link.
   - **Runnable:** only trying it can answer it (feel, speed, behavior). Mark it for a prototype.
   - **Decision:** ask only when all three hold: no source above can answer it because only the user knows it, the answer changes what gets built, and a wrong guess is costly to undo.
2. With no decision left, ask nothing and go on.
3. Otherwise ask one round, the costliest decision first. Leave out any question that depends on another open one. Number each, explain it in plain words, and give your recommended answer worded so that "yes" accepts it.
4. Ask a second round only when an answer opens another decision that passes the same test, or clashes with the code or an earlier answer.
5. Record each answer as `Decided` when the user chose it, or `Assumed` when they waved it through or said "you pick".
6. When the goal holds more than one project, spend the round on picking the first slice.

The user's "just go" ends the interview at once, and whatever is open becomes `Assumed`. The handed-back prompt lists both kinds, so the user corrects them there instead of confirming twice.

---

*Adapted from Matt Pocock's `grilling` (`mattpocock/skills`, MIT; see [`POCOCK-LICENSE`](../../tori-agents-writing/POCOCK-LICENSE)).*
