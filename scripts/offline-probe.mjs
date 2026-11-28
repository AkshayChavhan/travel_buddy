// Reproduces the offline router bounce (docs/TASKS.md, topic 12).
// Usage: npm run build && npm run start, then `node scripts/offline-probe.mjs`.
// Prints every document load, navigation and console error while: load Home
// online, go offline, reload Home, open an unknown URL, watch for 8 s.
import { chromium, devices } from "@playwright/test";
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices["Pixel 7"] });
const page = await context.newPage();
const log = [];
page.on("console", (m) => log.push(`[console ${m.type()}] ${m.text().slice(0, 200)}`));
page.on("framenavigated", (f) => { if (f === page.mainFrame()) log.push(`[nav] ${f.url()}`); });
page.on("response", (r) => { if (r.request().resourceType() === "document") log.push(`[doc] ${r.url()} ${r.status()} from-sw=${r.fromServiceWorker()}`); });
await page.goto("http://localhost:3000/");
await page.evaluate(() => navigator.serviceWorker.ready);
for (let i = 0; i < 40; i++) {
  const n = await page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; });
  if (n > 20) break; await page.waitForTimeout(500);
}
await context.setOffline(true);
await page.reload();
await page.getByRole("heading", { name: "Travel Buddy" }).waitFor();
log.push("--- offline, reloaded home, goto unknown");
await page.goto("http://localhost:3000/no-such-page-offline", { waitUntil: "domcontentloaded" }).catch((e) => log.push(`[goto error] ${e.message.slice(0, 120)}`));
for (let t = 0; t < 8; t++) {
  await page.waitForTimeout(1000);
  log.push(`[t+${t + 1}s] url=${page.url()} h1=${await page.locator("h1").first().textContent().catch(() => "?")}`);
}
console.log(log.join("\n"));
await browser.close();
