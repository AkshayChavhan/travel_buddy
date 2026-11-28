import { expect, type Page } from "@playwright/test";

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

/**
 * Sign in with a fresh email through the dev magic link (AUTH_DEV_LINKS=1 on
 * the test server). Downloads and the guide are gated since topic 10, so
 * every test that downloads a pack starts here.
 */
export async function signInByEmail(page: Page, next = "/", email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@example.com`): Promise<string> {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a sign-in link" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByRole("button", { name: /Open the link here/ }).click();
  await page.waitForURL((u) => u.pathname === next, { timeout: 15_000 });
  return email;
}
