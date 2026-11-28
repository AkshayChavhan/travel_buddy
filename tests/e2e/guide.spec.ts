import { expect, test } from "@playwright/test";

// The demo drive replays a real route at 10× over the sample pack, so the
// whole guide loop (engine → session → store → screen) is exercised without
// GPS. Speech is silent in headless Chromium; the card is what we assert on.
test.describe("guide screen with the demo drive", () => {
  test.setTimeout(150_000); // the demo covers ~15 km of road at 10× speed

  test("announces Karla Caves on the right, offers controls, and stops cleanly", async ({ page }) => {
    await page.goto("/guide");
    await page.getByRole("button", { name: /Try a demo drive/ }).click();

    await expect(page.getByText("Driving")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByLabel("Speed", { exact: true })).toContainText("80");

    const card = page.getByRole("heading", { level: 2 });
    await expect(card).toContainText("Karla Caves", { timeout: 90_000 });
    await expect(page.getByText(/on your right/i)).toBeVisible();

    // Controls are present and large.
    for (const name of ["Pause", "Stop guide", "Repeat", "Tell me more"]) {
      const b = page.getByRole("button", { name });
      await expect(b).toBeVisible();
      expect((await b.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(56);
    }

    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Paused")).toBeVisible();
    await page.getByRole("button", { name: "Resume" }).click();
    await expect(page.getByText("Driving")).toBeVisible();

    // Speed stepper writes the shared setting.
    await page.getByRole("button", { name: "Faster" }).click();
    await expect(page.getByLabel("Speech speed")).toHaveText("1.1×");

    await page.getByRole("button", { name: "Stop guide" }).click();
    await expect(page.getByRole("button", { name: "Start guide" })).toBeVisible();
  });
});
