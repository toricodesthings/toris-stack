# Interrogate

Adversaries try to break any diff the user names, not only one `tori-dev` built. A finding survives only when a run proves it. Report findings and apply no fixes.

## Steps

1. **Scope:** the branch, commit range, PR or paths the user names. Otherwise the branch diff from its merge base with the default branch, through the working tree.
2. **Intent:** restate what the change is meant to do, from the user's message, the commits and the PR description. Ask the user when it stays unclear.
3. **Fan out:** start two fresh workers, from different model families when the harness offers them, or one when it cannot. Each kickoff's first line is `Read <tori-dev>/references/worker-brief.md before anything else.`, then the scope, the intent and the brief below. It never carries the author's reasons why the change is right.
4. A boundary diff (as [`blast-radius.md`](../references/blast-radius.md) defines it) also gets one worker that runs that reference.
5. **Verify:** rerun each finding's command yourself. Keep it when the output shows the failure and the failure breaks the intent. Merge findings that share a root cause, and drop the rest.
6. With no subagent tool, write the kickoff and ask the user to run it in a fresh session. Until then, report `no independent adversary ran`.

## The brief

> Break this change. Commit nothing and edit no tracked file; keep repro scripts in a temp directory. Prove each finding with a run against the real code: a failing test, a repro script, or command output that shows the wrong behavior. For each finding, report a title, the exact command, the output it printed, and the output the intent requires. Leave out anything you did not run, including style, naming, structure, and risks that need a future change to matter. No findings is a valid result.

**Reply:** the intent; each verified finding with its command, output, how it breaks the intent, and which worker found it, or `no verified findings`; the count of dropped findings and why; what was not checked.
