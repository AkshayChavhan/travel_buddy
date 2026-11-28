import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { gotoOffline, signInByEmail } from "./helpers";

// The map (topic 09): tiles stored with the pack, map ready offline.
const { manifest, places } = JSON.parse(readFileSync(new URL("../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as {
  manifest: { id: string; placeCount: number; name: string };
  places: Array<{ id: string; name: string }>;
};
const karla = places.find((p) => p.name === "Karla Caves")!;

const storedTiles = (page: Page) =>
  page.evaluate(() => new Promise<number>((res) => { const r = indexedDB.open("travel-buddy"); r.onsuccess = () => { const c = r.result.transaction("tiles").objectStore("tiles").count(); c.onsuccess = () => res(c.result); }; }));

test.describe("map", () => {
  test.setTimeout(180_000);

  test("stores tiles with the pack and renders offline", async ({ page, context }) => {
    await signInByEmail(page, "/download"); // downloads are gated since topic 10
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.getByRole("tab", { name: "Popular" }).click();
    await page.locator("[data-slot=card]").filter({ hasText: manifest.name }).getByRole("button", { name: "Download", exact: true }).click();
    const row = page.locator("section").filter({ hasText: manifest.name });
    await expect(row).toContainText(`${manifest.placeCount} places`, { timeout: 30_000 });
    // Tiles follow the places; the row says so when they are all in.
    await expect(row).toContainText(/map \d+ tiles/, { timeout: 120_000 });
    const tiles = await storedTiles(page);
    expect(tiles).toBeGreaterThan(100);

    // Visit one place online: the worker keeps the page, so it opens offline below.
    await page.goto(`/place/${encodeURIComponent(karla.id)}`);
    await expect(page.getByRole("heading", { level: 1, name: "Karla Caves" })).toBeVisible();

    await page.goto("/map");
    const map = page.getByTestId("map");
    await expect(map).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
    await expect(page.locator(".maplibregl-canvas")).toBeVisible();
    await expect(page.getByText("OpenStreetMap")).toBeVisible();
    await expect(page.getByText(/could not load/)).toHaveCount(0); // Next's route announcer is also role=alert

    // Glyphs and sprites were warmed into the worker's cache by the download.
    await expect.poll(() => page.evaluate(async () => ((await caches.has("map-assets")) ? (await (await caches.open("map-assets")).keys()).length : 0)), { timeout: 20_000 }).toBeGreaterThan(3);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByTestId("map")).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
    await expect(page.getByText(/could not load/)).toHaveCount(0); // Next's route announcer is also role=alert
    expect(await storedTiles(page)).toBe(tiles);

    // A place page seen online works offline (page cache + IndexedDB); a never
    // visited one would need its route payload from the network (topic 12).
    await gotoOffline(page, `/place/${encodeURIComponent(karla.id)}`);
    await expect(page.getByRole("heading", { level: 1, name: "Karla Caves" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Open Karla Caves on the map" })).toBeVisible();
    await context.setOffline(false);
  });
});
