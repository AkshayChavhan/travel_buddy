import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { gotoOffline, signInByEmail } from "./helpers";

// Airplane mode, end to end. The server has the recorded Pune–Khandala pack
// (seeded by playwright.config's webServer command). No request mocking:
// Playwright bypasses service workers when routes are active, and the worker
// is exactly what this test is about.
const { manifest } = JSON.parse(readFileSync(new URL("../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as {
  manifest: { id: string; placeCount: number; name: string };
};

test.describe("offline after a download", () => {
  test.setTimeout(150_000);

  test("pack downloads, then the app, the pack and cached photos survive the network going away", async ({ page, context }) => {
    await signInByEmail(page, "/download"); // downloads are gated since topic 10
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.getByRole("tab", { name: "Popular" }).click();
    const card = page.locator("[data-slot=card]").filter({ hasText: manifest.name });
    await card.getByRole("button", { name: "Download", exact: true }).click();

    const onPhone = page.locator("section").filter({ hasText: manifest.name });
    await expect(onPhone).toContainText(`${manifest.placeCount} places`, { timeout: 30_000 });

    // Photo warming runs in the background against the real Wikimedia CDN.
    // Give it a little time; if this machine has no internet the cache stays
    // empty and the photo check below is skipped rather than failed.
    const cached = await expect
      .poll(async () => page.evaluate(async () => ((await caches.has("wikimedia-images")) ? (await (await caches.open("wikimedia-images")).keys()).length : 0)), { timeout: 20_000 })
      .toBeGreaterThan(5)
      .then(() => true, () => false);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Download" })).toBeVisible();
    await expect(page.locator("section").filter({ hasText: manifest.name })).toContainText(`${manifest.placeCount} places`);
    const places = await page.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open("travel-buddy"); r.onsuccess = () => { const c = r.result.transaction("places").objectStore("places").count(); c.onsuccess = () => res(c.result); }; }));
    expect(places).toBe(manifest.placeCount);

    if (cached) {
      const url = await page.evaluate(async () => (await (await caches.open("wikimedia-images")).keys())[0].url);
      const loaded = await page.evaluate((src) => new Promise<boolean>((res) => { const img = new Image(); img.onload = () => res(true); img.onerror = () => res(false); img.src = src; }), url);
      expect(loaded).toBe(true);
    } else {
      test.info().annotations.push({ type: "note", description: "photo cache empty (no internet?); photo check skipped" });
    }

    await gotoOffline(page, "/");
    await expect(page.getByText(`${manifest.placeCount} places`)).toBeVisible();
    await gotoOffline(page, "/guide");
    await page.getByRole("button", { name: /Try a demo drive/ }).click();
    await expect(page.getByText("Driving")).toBeVisible({ timeout: 20_000 });
    await context.setOffline(false);
  });
});
