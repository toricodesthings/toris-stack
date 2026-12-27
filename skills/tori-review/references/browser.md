# Browser

The one home for which browser tool a job gets. Every Tori skill and playbook follows it. Ask one question: can you already name the step and its expected result?

| Job | Tool |
| --- | --- |
| **Explore**, because you can't name it yet: design work (building, reworking or reviewing how a screen looks, feels or moves) and the exploring charters in `qa` | Playwright MCP, one step at a time, with screenshots |
| **Check** what you can name: user flows, a bug's red command (visual bugs too), proof, timings, before and after builds | A script that chains the steps |

- **The bundled scripts stay scripts.** `measure.mjs`, `snapshot.mjs` and `story.mjs` run in design work too: they measure and record, and the MCP looks. Neither replaces the other.
- **A small edit to existing UI** needs no design exploring: the `--shot` sheets of its `measure.mjs` gate (desktop and phone, both themes) are the look. Never write a screenshot script.
- **Sign in** the way the repo documents. When that fails, stop and report `Not checked` with the reason. Never fake the session or the app's own API to get past it: that proves nothing about the app.

## Playwright MCP

- Tools: `browser_navigate`, `browser_snapshot`, `browser_click`, `browser_type`, `browser_resize`, `browser_emulate_media` (light, dark, reduced motion), `browser_console_messages`, `browser_network_requests` and `browser_take_screenshot`. Harnesses prefix them with the server's name, and some list them only after a tool search, so search once before you call them missing.
- Read the page after each step and let it pick the next one. That is what this tool is for.
- Chain what needs no reading in one `browser_run_code_unsafe` call: seeding data, reaching a deep state, or catching motion halfway. It acts on the same page, so carry on from there step by step. A separate script opens its own browser and hands nothing over.
- For design, look at `1440` and `390` wide, light and dark, then open every state the target has. Save screenshots under `review/`.
- It blocks `file:` addresses, so serve local HTML over `http://localhost`.
- With no MCP or a locked profile, fall back and list `explored without the MCP` under **Not checked**. Design looks at the `measure.mjs --shot` sheets. `qa` scripts in rounds: print `ariaSnapshot()` of the page after a step, read it, and write the next steps from what it shows.

## Script

- Use the repo's own browser tests or `verify-<app>` harness first. Otherwise write one Playwright script, from a project with Playwright installed, that runs the whole flow in one call. `launchBrowser` in `<tori-design>/scripts/browser.mjs` finds the install and the browser.
- Check the result of each step, collect uncaught errors, console errors and failed requests, print one short line per check, and exit non-zero when one fails.
- A reviewer keeps it under `review/`. A bug fix keeps it as the regression test when the repo can run it.
- With no Playwright install, pass the same steps to the MCP's `browser_run_code_unsafe`. With neither, report `Not checked` with the reason.
