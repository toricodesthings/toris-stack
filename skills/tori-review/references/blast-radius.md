# Blast radius

Run this for a boundary diff: one that touches a wire format, a database schema or stored data, auth or permissions, money, teardown or lifecycle order, or a public API another repo calls. Listing callers is not the job; a search does that in a second. The job is the breakage a search cannot see.

## The certainty ladder

For each fact the change's safety depends on, get it as far down this ladder as is cheap, and say where it stopped.

1. **Claimed.** You said so. Worth nothing on its own.
2. **Cited a line.** A real `file:line`, or the library's own source at its pinned version.
3. **Walked the failure path.** You traced the bad case step by step and it does not reach.
4. **Ran real code.** A short script or test calls the real function and fails loudly if you are wrong.
5. **Reproduced on the live surface.** The running app shows it.

A boundary diff needs rung 4 or 5 for the safety fact and for each risk you call confirmed. A risk you clear needs rung 2 or 3.

## Steps

1. Read the diff and name what it now does differently, including the part the diff does not spell out.
2. Find the one fact the change is safe because of (for example: "this call only drops cache entries that are already dead"). If it holds, most risks clear at once.
3. Look where a search stops: the library source at its pinned version, when code runs (microtasks, teardown order), the JSON an API returns, a database column, a wire format read by another language, a feature flag, callers in other repos.
4. For each risk, give a real chance and a real cost. Keep the confirmed ones; list the cleared ones separately with why.
5. Prove the safety fact and each confirmed risk with a short runnable script that imports what the app ships. Run it and paste the output.

## Hand back

- **What it does**, including the part that is not obvious.
- **The safety fact**, the rung it reached, and the script output, or `unproven`.
- **Risks**: how it breaks, `file:line`, chance, cost, and the check.
- **Cleared**: what you checked and why it is fine.
