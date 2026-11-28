import type { Page } from "@playwright/test";

// Offline, Next's router sometimes undoes a fresh navigation and lands back on
// the previous page (docs/TASKS.md, topic 12, with scripts/offline-probe.mjs).
// Until that is fixed, tests that must reach a page offline load it, give the
// router a moment, and try again if it bounced. The attempt count is in the
// assertion message so a flake shows up as such, not as a mystery timeout.
export async function gotoOffline(page: Page, path: string, attempts = 3): Promise<number> {
  for (let i = 1; i <= attempts; i++) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1_500);
    if (new URL(page.url()).pathname === path) return i;
  }
  throw new Error(`${path} bounced ${attempts} times offline (known issue, topic 12)`);
}
