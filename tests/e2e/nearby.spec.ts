import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { signInByEmail } from "./helpers";

// The tap-to-hear flow (topic 08) on the real Pune–Khandala pack with a
// mocked GPS fix. No request mocking: the service worker stays in play.
const { manifest, places } = JSON.parse(readFileSync(new URL("../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as {
  manifest: { id: string; placeCount: number; name: string };
  places: Array<{ name: string; lat: number; lng: number }>;
};
const karla = places.find((p) => p.name === "Karla Caves")!;

async function downloadPack(page: Page) {
  await signInByEmail(page, "/download"); // downloads are gated since topic 10
  await page.getByRole("tab", { name: "Popular" }).click();
  await page.locator("[data-slot=card]").filter({ hasText: manifest.name }).getByRole("button", { name: "Download", exact: true }).click();
  await expect(page.locator("section").filter({ hasText: manifest.name })).toContainText(`${manifest.placeCount} places`, { timeout: 30_000 });
}

test.describe("Nearby and place detail", () => {
  test.setTimeout(120_000);

  test.describe("standing at Karla Caves", () => {
    test.use({ geolocation: { latitude: karla.lat, longitude: karla.lng, accuracy: 12 }, permissions: ["geolocation"] });

    test("lists, filters, plays, opens detail, saves, and comes back to the same list", async ({ page }) => {
      await downloadPack(page);

      await page.goto("/nearby");
      await expect(page.getByText("Within 2 km of you")).toBeVisible({ timeout: 15_000 });
      // Scoped to the page body: the bottom tab bar is a list too.
      const rows = page.getByRole("main").getByRole("listitem");
      const karlaRow = rows.filter({ hasText: "Karla Caves" });
      await expect(karlaRow).toContainText("right here");
      // Nothing else within 2 km (see the unit test in 8.1).
      await expect(rows).toHaveCount(1);

      await page.getByRole("tab", { name: "5 km" }).click();
      await expect(page.getByText("Within 5 km of you")).toBeVisible();
      await expect(rows.filter({ hasText: "Shirvata Dam" })).toContainText("3.5 kilometres north-west");

      await page.getByRole("button", { name: "Lakes (3)" }).click();
      await expect(rows.filter({ hasText: "Shirvata Dam" })).toHaveCount(0);
      await expect(rows).toHaveCount(3);

      await page.getByRole("searchbox", { name: "Search by name" }).fill("shiro");
      await expect(rows).toHaveCount(1);
      await page.getByRole("button", { name: "Play guide for Shirota Lake" }).click();
      await expect(page.getByRole("button", { name: "Pause guide for Shirota Lake" })).toBeVisible();

      // Clear the filters and open Karla's detail page.
      await page.getByRole("searchbox", { name: "Search by name" }).fill("");
      await page.getByRole("button", { name: /^All \(/ }).click();
      await page.getByRole("link", { name: /Karla Caves/ }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Karla Caves" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Famous for" })).toBeVisible();
      await page.getByRole("button", { name: "Play the story" }).click();
      await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
      await page.getByRole("button", { name: "Stop narration" }).click();
      await expect(page.getByRole("button", { name: "Play the story" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Wikipedia" })).toHaveAttribute("href", /wikipedia\.org\/wiki\/Karla_Caves/);
      await expect(page.getByRole("link", { name: /Shirvata Dam/ })).toBeVisible();

      await page.getByRole("button", { name: "Save" }).click();
      await expect(page.getByRole("button", { name: "Saved, tap to remove" })).toBeVisible();

      // Back lands on the same 5 km list, not a fresh location prompt.
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.getByText("Within 5 km of you")).toBeVisible();
      await expect(rows.filter({ hasText: "Shirvata Dam" })).toBeVisible();
      await page.getByRole("button", { name: "Saved only" }).click();
      await expect(rows).toHaveCount(1);

      await page.getByRole("link", { name: "Home" }).click();
      await expect(page.getByText("Saved places")).toBeVisible();
      await expect(page.getByRole("link", { name: /Karla Caves/ })).toBeVisible();
    });
  });

  test.describe("location refused", () => {
    test("offers to browse a pack and anchors at its most famous place", async ({ page }) => {
      await downloadPack(page);
      await page.goto("/nearby");
      await expect(page.getByText("Location permission was refused.")).toBeVisible({ timeout: 15_000 });
      await page.getByRole("button", { name: manifest.name }).click();
      await expect(page.getByText("Within 2 km of Karla Caves")).toBeVisible();
      await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: "Karla Caves" })).toContainText("right here");
    });
  });
});
