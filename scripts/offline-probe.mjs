// Reproduces the offline navigation bounce (docs/TASKS.md, topic 12).
// Usage: npm run build && npm run start, then `node scripts/offline-probe.mjs`.
// Downloads the recorded pack, goes offline, then moves around by tapping the
// app's own links and by address-bar loads, printing every document request
// and where the page actually ended up. A "[req] X" followed by a "[req] <the
// previous page>" is the bounce.
import { chromium, devices } from "@playwright/test";
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices["Pixel 7"] });
const page = await context.newPage();
const log = [];
const short = (u) => u.replace("http://localhost:3000", "");
page.on("request", (r) => { if (r.resourceType() === "document") log.push(`[req] ${short(r.url())}`); });
const where = async (tag) => log.push(`    ${tag}: url=${short(page.url())} h1=${await page.locator("h1").first().textContent({ timeout: 3000 }).catch(() => "?")}`);
await page.goto("http://localhost:3000/download");
await page.evaluate(() => navigator.serviceWorker.ready);
await page.getByRole("tab", { name: "Popular" }).click();
await page.locator("[data-slot=card]").filter({ hasText: "Route 67 km" }).getByRole("button", { name: "Download", exact: true }).click();
await page.locator("section").filter({ hasText: "Route 67 km" }).getByText(/map \d+ tiles/).waitFor({ timeout: 120_000 });
await context.setOffline(true);
for (let round = 1; round <= 2; round++) {
  log.push(`--- round ${round}`);
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(2000);
  await where("after reload");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home", exact: true }).click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(2000);
  await where("after tap Home");
  await page.getByRole("link", { name: "Start guide" }).click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await where("after tap Start guide");
  await page.goto("http://localhost:3000/nearby", { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(2500);
  await where("after address-bar /nearby");
  await page.goto("http://localhost:3000/download", { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(1500);
}
console.log(log.join("\n"));
await browser.close();
