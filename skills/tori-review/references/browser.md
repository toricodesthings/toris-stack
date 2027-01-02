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

## Show it in chat

The reader may be on a phone, where a picture that fails to load can't be opened.

- **Pictures:** use the repo's `wireframe:shots` or the `--shot` sheets. Write each as a Markdown image with its absolute path, alone on its line.
- **Spaces break the path:** write each one as `%20`, because Markdown ends the address at a raw space and the chat shows plain text.
- **Folder:** send pictures only from a folder that stays put, never from a temp folder or a draft that is about to move, because the chat loads the file each time it is opened.
- **Links:** send one `http://localhost:<port>/…` link per option, and keep that server running. Use `localhost` rather than `127.0.0.1`, which some phone previews rewrite.
- **Many states:** send one contact sheet. In T3 Code, `html_render` can show one page that keeps its own copy of the pictures.

## Script

- Use the repo's own browser tests or `verify-<app>` harness first. Otherwise write one Playwright script that runs the whole flow in one call, and start its browser with `launchBrowser` from `<tori-design>/scripts/browser.mjs`.
- Check the result of each step, collect uncaught errors, console errors and failed requests, print one short line per check, and exit non-zero when one fails.
- A reviewer keeps it under `review/`. A bug fix keeps it as the regression test when the repo can run it.

### Find Playwright

`launchBrowser` looks for the package beside itself, then in the folder you run it from and every folder above. It searches nowhere else. For the browser it takes `CHROME_PATH`, then an installed Chrome or Chromium, then Playwright's own. So the folder you run from decides. Take the first of these that works, and stop there:

1. **This repo:** the app's folder, which also covers the repo root. When a `package.json` lists Playwright but `node_modules` lacks it, run `pnpm install`.
2. **The projects beside it:** one look from the repo root, `ls -d ../*/node_modules/playwright ../*/apps/*/node_modules/playwright`. Run your script from the project that has it, and change nothing there.
3. **The MCP:** pass the same steps to `browser_run_code_unsafe`.
4. **None of them:** report `Not checked` with the reason.

- Never search the home folder or the whole disk (`find /`, `find ~`): it takes minutes and holds up everything after it.
- A web app that got past step 1 is missing a dependency. Say so in the report: a `tori-review` repo review installs it.
