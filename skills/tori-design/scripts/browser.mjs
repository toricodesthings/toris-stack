// Shared Playwright launcher and CLI dimension parser for tori-design and tori-design-review scripts.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

export function parsePositiveInt(name, value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    console.error(`--${name} must be a whole number above 0, got "${value}"`);
    process.exit(1);
  }
  return n;
}

export async function launchBrowser(launchOpts = {}) {
  let kit = null;
  for (const name of ["playwright", "playwright-core"]) {
    try {
      kit = await import(name);
      break;
    } catch {}
    try {
      kit = createRequire(join(process.cwd(), "package.json"))(name);
      break;
    } catch {}
  }
  if (!kit) {
    console.error("Playwright is not installed. In your project, run `pnpm add -D playwright` followed by `pnpm exec playwright install chromium`.");
    process.exit(1);
  }
  const chrome = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  return kit.chromium.launch({ ...(chrome ? { executablePath: chrome } : {}), ...launchOpts });
}
