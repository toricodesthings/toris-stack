<p align="center">
  <img src="./favicon.svg" alt="Toris Stack logo" width="96" />
</p>

# Toris Stack

Eight skills that teach your AI coding agent some manners: plan before building, fix the cause and not the symptom, get a second opinion, and never ship a purple gradient.

It works in Claude Code, Codex, Gemini CLI and Antigravity, with any framework. You type a command, say what you want in normal words, and the skill picks the right steps.

**Jump to:** [Install](#install) · [Which command do I use?](#which-command-do-i-use) · [Recipes](#recipes) · [Good to know](#good-to-know)

## The 30-second version

| You want to... | Type |
| --- | --- |
| Build, fix, speed up or understand code | `/tori-dev` |
| Design a new feature or polish a screen | `/tori-design` |
| Get an honest second opinion | `/tori-review` |
| Set up or tidy a repo | `/tori-repo` |
| Write docs people will read | `/tori-agents-writing` |
| Turn a messy idea into a clear prompt | `/you-get-me` |
| Have that explained again, but for a tired human | `/too-tired-for-ts` |

The eighth skill, `typescript-best-practices`, has no job for you. It loads by itself when the agent touches `.ts` or `.tsx` files.

**Not sure?** Start with `/tori-dev` for code and `/you-get-me` for a fuzzy idea.

## Install

### Claude Code

Register the marketplace and install the plugin:

```bash
claude plugin marketplace add toricodesthings/toris-stack
claude plugin install toris-stack@toricodesthings
```

Start a new Claude Code session or run `/reload-plugins` in an open one so all eight skills load. Pull future updates with:

```bash
claude plugin update toris-stack@toricodesthings
```

This updates the installed plugin in place for your next session or reload.

### Codex, Gemini CLI, and Antigravity

Link each skill folder directly under your project's `.agents/skills/` directory, because these tools scan only top-level folders there. The review skills read their `tori-*` siblings, so link the full `tori-*` group together and include `typescript-best-practices` and the two prompt utilities as needed:

```bash
mkdir -p .agents/skills
for s in tori-design tori-repo tori-review tori-dev tori-agents-writing too-tired-for-ts you-get-me typescript-best-practices; do
  ln -s /path/to/toris-stack/skills/$s .agents/skills/$s
done
printf '%s\n' '.agents/skills/tori-*' '.agents/skills/too-tired-for-ts' '.agents/skills/you-get-me' '.agents/skills/typescript-best-practices' >> .gitignore
```

This creates top-level symlinks in `.agents/skills/` and keeps them out of your project's git status.

## Which command do I use?

Find your situation, copy the line, and swap in your own words. You never need to name a playbook: the skill reads your request and picks one.

### Something is broken

| Situation | Say this |
| --- | --- |
| You found a bug | `/tori-dev fix: two people can book the same room at once` |
| It fails now and then, and nobody knows why | `/tori-dev checkout hangs about once a day, find out why` |
| It jumps while loading | `/tori-dev the page jumps as it loads and I tap the wrong button` |
| You have a log, trace or profile to dig through | `/tori-dev work out what went wrong from logs/crash.txt` |
| A button looks off or sits crooked | `/tori-design the Cancel button sits too low, line it up` |

Bugs skip the planning stage. The agent reproduces the bug, fixes the cause, and shows you the failing and then passing output.

### Something is slow

| Situation | Say this |
| --- | --- |
| One page, query or function is slow | `/tori-dev the search page takes 4 seconds, make it faster` |
| You have a number to hit | `/tori-dev get the main bundle under 200 KB and keep going until it is` |
| It is slow and you can't tell where | `/tori-dev profile the import job and tell me the bottleneck` |

It measures before and after, so "faster" comes with a number.

### You want something new

| Situation | Say this |
| --- | --- |
| A new feature | `/tori-dev add a waitlist for full rooms` |
| You approved the plan | `/tori-dev implement 0.4.0` |
| A small change, and you know its shape | `/tori-dev add a --json flag to the export script` |
| Two approaches, and you can't choose | `/tori-dev prototype polling versus websockets for live updates` |
| Your idea is still a cloud | `/you-get-me I want some kind of sharing thing for teams` |

New features get a written plan first. Nothing is built until you say yes.

### Design

| Situation | Say this |
| --- | --- |
| A fresh design for the feature you're building | `/tori-design a settings screen for notifications` |
| You want to see options | `/tori-design show me options for the empty inbox` |
| Polish a screen you already have | `/tori-design tighten the spacing on the pricing page` |
| Start a new app's look from zero | `/tori-design set up the design system for this new app` |
| Write down your app's design rules | `/tori-design create a design contract for this app` |

New screens get three working options. You pick one, it adds the best parts of the others and polishes the result, and you give the final OK. Fixes and polish go straight to the edit. Ask it for a critique and it runs the full design review for you.

### Review: design, code and everything else

| Situation | Say this |
| --- | --- |
| "Does this screen look good?" | `/tori-review the settings screen` |
| Check every screen at once | `/tori-review all the design` |
| The motion feels off, or there is too much of it | `/tori-review do the animations in the sidebar feel right?` |
| Check code before you ship | `/tori-review my uncommitted changes` |
| Check a pull request or branch | `/tori-review PR 42` |
| Click through the running app | `/tori-review qa the signup flow on localhost:3000` |
| Check the repo's structure and docs | `/tori-review this repo` |
| Find the code most worth reshaping | `/tori-review architecture: we're adding team billing next, what should change first?` |
| Find useless comments | `/tori-review comments in src/` |
| Untangle `isLoading && !hasError && isReady` | `/tori-review state in the upload module` |
| You are halfway and want a sanity check | `/tori-review check where I'm at` |

With no target, it reviews what you're working on now. A review only reports, and ends with one offer to fix everything. One exception: `/tori-review this repo` installs Playwright in a web app that lacks it, and leaves that change uncommitted for you. Say "review and fix" and it skips the offer.

### Starting a repo

| Situation | Say this |
| --- | --- |
| A new or empty repo | `/tori-repo set up this repo` |
| Add an app, service or package to it | `/tori-repo add an area for the mobile app` |
| Add a skill to the repo | `/tori-repo add a skill for running database migrations` |
| Teach agents how to test your app | `/tori-dev create a verify harness for this app` |

Setup adds the agent instructions, a docs folder (your plans in it stay off GitHub), safety rules and check settings. It never overwrites a file you already have: it lists the differences instead.

### Aligning a messy repo

| Situation | Say this |
| --- | --- |
| Find out how far it has drifted | `/tori-review this repo` |
| Bring it back in line | `/tori-repo align this repo` |
| Compare several repos | `/tori-review ../app-one and ../app-two` |
| Clean up code without changing what it does | `/tori-dev refactor the billing module, same behavior` |
| Agents keep making the same mistake | `/tori-dev correct: agents keep adding API calls inside components` |
| You keep changing the same thing by hand | `/tori-dev I keep swapping your shadows for borders, make it stick` |

Aligning shows you every planned move, then makes it, one commit per concern. Files with uncommitted work stay untouched.

### Writing things up

| Situation | Say this |
| --- | --- |
| A README or guide | `/tori-agents-writing write a README for this project` |
| Instructions for agents | `/tori-agents-writing tighten AGENTS.md` |
| A commit message or PR description | `/tori-agents-writing write the PR description for this branch` |
| A spec, RFC or skill | `/tori-agents-writing draft an RFC for the new sync API` |
| It reads like a robot wrote it | `/tori-agents-writing unslop docs/guide.md` |

Words inside the app, such as button labels and empty states, belong to `/tori-design`.

### Understanding, pausing and picking up again

| Situation | Say this |
| --- | --- |
| "How does this work?" | `/tori-dev how does login work here?` |
| "Why on earth is it like this?" | `/tori-dev why do we cache users twice?` |
| "Is this a known bug? Does the new beta fix it?" | `/tori-dev research why Vite drops our worker on reload` |
| Stop for today | `/tori-dev pause` |
| Carry on tomorrow | `/tori-dev resume` |
| The last answer was too technical | `/too-tired-for-ts` |

Questions are read-only, so asking one never changes your code.

## Recipes

Some jobs take more than one command. These chains work well:

- **Idea to shipped feature:** `/you-get-me` to sharpen the idea, `/tori-dev` to plan it, approve the plan, `/tori-dev` to build it, then `/tori-review`.
- **New screen:** `/tori-design` for three options, pick one, OK the polished version, let it build, then `/tori-review` the result.
- **Brand-new app:** `/tori-repo set up this repo`, `/tori-design` for the look, then `/tori-dev` for the first feature.
- **Inherited a mess:** `/tori-review this repo`, then `/tori-repo align this repo` with that report.
- **Before a release:** `/tori-review my changes`, approve the fixes, then `/tori-review qa` on the running app.

### Which of the two?

| These two | The difference |
| --- | --- |
| `/tori-design` or `/tori-review` | Design is for a fresh look on what you're building. Review judges what exists. Ask either one for a design review and you get the same review. |
| `/tori-repo` or `/tori-review this repo` | Repo makes the changes. Review tells you what is wrong. |
| `/tori-repo` or `/tori-agents-writing` | Repo decides where a doc lives. Writing decides how it reads. |
| `/you-get-me` or `/tori-dev` | The first hands you a better prompt and stops. The second does the work. |

## Good to know

- **Commands differ a little by tool:**

  | Tool | How to call a skill |
  | --- | --- |
  | Claude Code, Antigravity | `/tori-dev` |
  | Codex | `$tori-dev` |
  | Gemini CLI, or any other | Ask by name: `run tori-dev on this bug` |

  If another plugin uses the same name in Claude Code, type the long form: `/toris-stack:tori-dev`.
- **They decide the small things.** Each choice is listed as `Assumed`. They stop only to deploy, publish, spend money, message someone, loosen a permission, lose work for good, or settle what your product should be.
- **They wait to be called.** Seven of the eight run only when you name them.
- **The builder doesn't grade its own work.** `tori-dev` and `tori-review` start fresh agents to check things. That takes longer and uses more of your plan, so a one-line tweak may not need them.
- **`tori-dev` commits as it goes.** After a check passes it also pushes to your current branch, unless that push would deploy, and it never opens a pull request. Say `don't push` if you would rather do that yourself.
- **Safety hooks come with the plugin install,** not with linked skill folders. They block commits that skip your checks and stop agents reading secret files such as `.env`. They also catch design and repo problems before the agent finishes. They also format each file the agent writes and run your checks before it pushes or releases, using the commands in the repo's `.tori-hooks.json`. `tori-repo` writes that file for the languages it finds. You approve its commands once per repo, and again if they change. Set `TORI_HOOKS=0` to turn them off. In Antigravity they run only where it loads a plugin's hooks: its ACP server, which T3 Code uses, does not yet.

## Meet the skills

| Skill | Its job |
| --- | --- |
| [`tori-dev`](skills/tori-dev/SKILL.md) | Engineering front door with 15 playbooks, from quick fixes to long-running goals |
| [`tori-design`](skills/tori-design/SKILL.md) | Design system: painterly light, glass, springy motion, and a ban on AI slop |
| [`tori-review`](skills/tori-review/SKILL.md) | Seven kinds of review: code, live app, design, repo, architecture, comments and state |
| [`tori-repo`](skills/tori-repo/SKILL.md) | Twelve conventions that keep every repo laid out the same way |
| [`tori-agents-writing`](skills/tori-agents-writing/SKILL.md) | Clear writing for people and agents, with a script that catches robot words |
| [`you-get-me`](skills/you-get-me/SKILL.md) | Turns a rough draft into one prompt you both agree on |
| [`too-tired-for-ts`](skills/too-tired-for-ts/SKILL.md) | Says it again in short, plain words |
| [`typescript-best-practices`](skills/typescript-best-practices/SKILL.md) | Safer TypeScript, loaded automatically |

## What's in the box

- `skills/`: the eight skills, each with its own guides, scripts and tests.
- `hooks/`: the safety hooks.
- `evals/`: real tasks that check routing and token use against a saved baseline (`node evals/run.mjs --help`).
- `CHANGELOG.md`: what changed in each version.

To work on the stack itself, run `pnpm install`, then `pnpm check` to run every test and lint rule.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
