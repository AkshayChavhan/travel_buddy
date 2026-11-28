import { expect, test } from "@playwright/test";

// The three things that make this a PWA: an installable manifest, a service
// worker that controls the page, and a shell that loads with the network off.
test.describe("PWA shell", () => {
  test("manifest is linked and installable-shaped", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(href).toBeTruthy();
    const manifest = await (await request.get(href!)).json();
    expect(manifest.name).toBe("Travel Buddy");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes}${i.purpose ? ":" + i.purpose : ""}`);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512", "512x512:maskable"]));
  });

  test("service worker registers, activates and precaches the shell", async ({ page }) => {
    await page.goto("/");
    const state = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      // Give precaching a moment to finish after activation.
      for (let i = 0; i < 50; i++) {
        const keys = await caches.keys();
        let n = 0;
        for (const k of keys) n += (await (await caches.open(k)).keys()).length;
        if (n > 20) return { scope: reg.scope, caches: keys, cached: n };
        await new Promise((r) => setTimeout(r, 100));
      }
      return { scope: reg.scope, caches: await caches.keys(), cached: -1 };
    });
    expect(state.scope).toBe("http://localhost:3000/");
    expect(state.cached).toBeGreaterThan(20);
  });

  test("home screen still loads with the network off", async ({ page, context }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    // Wait for the precache to actually hold the shell before cutting the network;
    // a fixed delay was flaky when other tests had just run.
    await expect
      .poll(async () => page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).length; return n; }), { timeout: 20_000 })
      .toBeGreaterThan(20);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Travel Buddy" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Start guide" })).toBeVisible();
    // A URL the worker has never seen gets the offline screen from the worker.
    // Next's router then sometimes hard-navigates to Home (a second document
    // load of "/", reproducible with scripts/offline-probe.mjs; tracked for
    // topic 12). Either way the user is inside the app, never on a browser
    // error page, and that is what is asserted here.
    await page.goto("/no-such-page-offline", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /offline|Travel Buddy/ })).toBeVisible({ timeout: 15_000 });
    await context.setOffline(false);
  });

  test("tab bar reaches every tab and targets are thumb-sized", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const name of ["Download", "Nearby", "Map", "Settings", "Home"]) {
      const link = nav.getByRole("link", { name, exact: true });
      const box = await link.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
      await link.click();
      await expect(page).toHaveURL(name === "Home" ? "/" : new RegExp(`/${name.toLowerCase()}$`));
    }
  });
});
