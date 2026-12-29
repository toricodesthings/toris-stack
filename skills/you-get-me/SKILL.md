---
name: you-get-me
description: >-
  Manual only: use it only when the user asks for you-get-me by name. Turns
  an unclear or rough draft into one prompt for the skill that runs next: finds
  the real problem, names the expert terms the draft was missing, settles what
  it can and asks only what the user alone can settle. Edits no files.
disable-model-invocation: true
---

# You Get Me

Turn the user's draft, one line or many pages, into one prompt that gets the right work done, then hand it back. Do not start the work itself.

Whoever runs the prompt can read the repo, and usually loads `tori-dev`, which already knows how to work. Neither can know what the user means, and neither will stop to ask what an expert would have warned them about. The prompt brings those two things, and says each once.

**Clarify and Sharpen are how you think, not what you print.** Work through every question in Sections 1 and 2, then let the answers show up only as lines of the prompt. Never hand back a pass, its answers or its name.

## 1. Clarify

- Stop before editing files, running state-changing commands, or starting build work.
- Read what the user wrote with the request (Claude Code passes it here: `$ARGUMENTS`), then follow what they do through the real code or screen until you reach what they see. Believe the code over any comment or doc about it.
- Say it back to yourself in plain words until all four are settled:
  - **Goal:** one end state the user could check.
  - **Ask:** the concrete change, answer or output, and the exact place they pointed at.
  - **Problem:** the real cause or reason behind it, checked against everything they described.
  - **Gaps:** each detail you settle for them, with a short reason.
- **Reframe:** read [`references/reframe.md`](./references/reframe.md) when the draft describes a symptom, a feeling or a rough idea. Skip it when the draft already names the right concepts. When it describes movement in everyday words, also read [`references/motion-words.md`](./references/motion-words.md).
- **Interview (rare):** when you can recommend an answer, write the prompt on it and put that choice first under **Check this**. Nothing is built yet, so a wrong guess costs one short reply. Otherwise never ask the user a question before reading [`references/interview.md`](./references/interview.md).

## 2. Sharpen: Deeper, Not Bigger

Raise the rigor and keep the scope. Answer all four, on every task that is more than one obvious line:

1. **What would a top professional do here that the draft did not ask for?** Walk the thing through its whole life: every way in, every kind of person who touches it, every state it can meet (first run, empty, offline, locked, in the background), what changes midway, how it ends or gets taken away, and what is left behind. Keep the failure modes, edge cases and quality bar that would change the result here. Add no features.
2. **What is the rawest material?** Go to it now: source, history, logs, live state, numbers you can measure. The prompt carries what you found there. It names a source only when the agent would miss it or wrongly trust it, such as a live setting the repo cannot show, or a doc the code contradicts.
3. **Which method would an expert use?** Name it when this task needs one that the next skill does not bring.
4. **What, other than you or the user, proves the result?** Name the proof that is special to this task, and any existing check that would pass while the result is wrong.

Stop digging once you know the cause, the choices that shape the work and what would go wrong. The next skill investigates, designs and tests, so finishing its design here only makes a second one it has to obey.

An open choice an experiment can settle stays open: name what to compare and what decides it. A product or preference choice is the user's: write the one you recommend as `Assumed`.

## 3. Pick What Runs Next

Use the skill the user names, or the first row that fits. Leave out what it already brings, because two versions of one rule make the agent weigh them.

| Next | It already brings | The prompt must bring |
| --- | --- | --- |
| `tori-review`: judge something that exists | Which review to run, scripts, evidence, verdict, a general checklist | The target, and each risk you found as a question on its own line, worst first. Then the standard checks of that field for the whole path, entry to exit, named together in one line, because a risk nobody names may never be checked |
| `tori-design`: a fresh look, or options to pick from | Options, design contract, screenshots, gates | The feeling, the references, what must not change |
| `tori-dev`: any other work in a repo | Finding files, plan, prototypes, tests, proof, reviewers, commits, push, changelog | The outcome, and any look or approach already chosen, so it offers no options |
| No skill, or another tool | Nothing | All of the above, any step it would do badly alone (such as the exact questions to ask), and one `Check:` line with the command or view that proves it |

The repo's `AGENTS.md` loads by itself, so its commands and rules stay out too. Talk about process only when the user wants an exception, in one `Override:` line.

## 4. Write the Prompt

Use this shape, and drop any line with nothing to say:

```text
<The outcome in one or two sentences, keeping the user's own words for how it should feel.>

<What is really wrong, by its expert name, and where it lives. "Likely cause" when you read it but did not see it happen.>

- **<Expert term>:** <what to do about it in this exact place>

Traps:
- <what would go wrong here, and where>. <The way round it, when you know one.>

Done when: <what the user will see or be able to do, and the special proof from Sharpen>
Keep: <a limit the user set>
Assumed: <choice>, <short reason>
Leave alone: <the nearby thing an agent would be tempted to touch>
```

- **Keep a line only when it passes both tests.** There is no word limit: a long prompt where every line passes is right, and a short one that dropped a cause or a trap is wrong.
  - **Not said already:** no other line of this prompt, the next skill or `AGENTS.md` says it.
  - **Not found anyway:** the agent would miss it, or meet it too late. What it meets while doing the work stays out: file lists, line numbers, and how to build each part. What stays in is the cause, a choice that is the user's, the expert's concern, and anything that would pass every check and still be wrong.
- **Name what must hold.** When you suggest a technique you have not tried, say so, because the next skill tests those.
- **Settle, don't just warn.** When a trap hides a choice, make the choice as `Assumed` instead of leaving the agent to find out it exists.
- **Check it against the repo's bans.** Go through every "no", "never", "only" and "not without asking" in the `AGENTS.md` files and manifesto you read, and hold each `Assumed` and each term against it. When one clashes, choose an answer that keeps the rule. When only breaking it gives the user what they asked for, quote the line in the prompt, say why, and put it first under **Check this**.
- **Today or later:** state as a fact only what the code does now. A problem the change itself could create says so.
- **Read it back as the agent who must obey it.** Every line aims at the place the user pointed to, no line sends the work into another line's trap, and no limit blocks the evidence the prompt asks for.
- Separate jobs become one prompt each, in order, each able to run alone.

## 5. Hand Back

When the interview has questions, ask them first and write the prompt after the answers. Return, in this order:

1. The prompt in one fenced block, and the skill to run it with.
2. **New words:** each expert term in a few plain words, so the user can use it next time.
3. **Check this:** the one or two assumptions that would change the result most, and anything true only today, such as an image to attach or another session in the same files.

Then stop. On a correction, hand back the whole prompt again, never a patch to paste in.
