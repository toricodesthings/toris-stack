// Shared Playwright launcher and CLI dimension parser for tori-design and tori-review scripts.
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

// Under WSL, headless Chromium draws in software until it is pointed at Mesa's D3D12 driver and Wayland is out of the way.
const wslGpu = () => {
  if (!existsSync("/dev/dxg")) return {};
  const { WAYLAND_DISPLAY: _, ...env } = process.env;
  return { args: ["--use-angle=gl", "--ignore-gpu-blocklist"], env: { GALLIUM_DRIVER: "d3d12", ...env } };
};

export async function launchBrowser(launchOpts = {}) {
  let kit = null;
  for (const name of ["playwright", "@playwright/test", "playwright-core"]) {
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
    console.error(`Playwright was not found from ${process.cwd()} upward. Follow "Find Playwright" in tori-review/references/browser.md, and never search the whole disk.`);
    process.exit(1);
  }
  const chrome = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  const gpu = wslGpu();
  // Only the full Chromium build reaches the GPU; the default headless shell does not.
  const build = chrome ? { executablePath: chrome } : gpu.args ? { channel: "chromium" } : {};
  return kit.chromium.launch({ ...build, ...gpu, ...launchOpts, args: [...(gpu.args ?? []), ...(launchOpts.args ?? [])] });
}
