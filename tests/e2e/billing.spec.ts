import { expect, test, type Page } from "@playwright/test";
import { gotoOffline, signInByEmail } from "./helpers";

// The life of an account (topic 10), in fake billing mode with dev links:
// anonymous → trial → subscribed → failed charge → expired/locked → sign out.

const storedToken = (page: Page) =>
  page.evaluate(() => new Promise<string | null>((res) => { const r = indexedDB.open("travel-buddy"); r.onsuccess = () => { const g = r.result.transaction("kv").objectStore("kv").get("account:entitlement"); g.onsuccess = () => res(g.result ? "yes" : null); }; }));

test.describe("account and billing", () => {
  test.setTimeout(120_000);

  test("anonymous phones are sent to sign in before a download", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("status")).toContainText("Not signed in");
    await page.goto("/download");
    await page.getByRole("tab", { name: "Region" }).click();
    await page.getByRole("button", { name: "Download", exact: true }).first().click();
    await expect(page).toHaveURL(/\/login\?next=%2Fdownload/);
  });

  test("trial, subscribe, failed charge, expiry and lock, offline, sign out", async ({ page, context }) => {
    const email = await signInByEmail(page, "/download");

    await page.goto("/");
    await expect(page.getByRole("status")).toHaveCount(0); // quiet during the trial
    await page.goto("/account");
    await expect(page.getByText("Free trial, 10 days left")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();

    await page.getByRole("button", { name: /Subscribe · ₹50 a month/ }).click();
    await expect(page.getByText("Subscribed")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Paid up until/)).toBeVisible();

    // A failed renewal: Razorpay's halted event, period end yesterday → grace.
    await page.getByRole("button", { name: "Simulate failed charge" }).click();
    await expect(page.getByText("Payment failed")).toBeVisible({ timeout: 15_000 });
    await page.goto("/guide");
    await page.getByRole("button", { name: "Start guide" }).click();
    await expect(page).not.toHaveURL(/locked/); // grace: the guide may start (GPS is absent here, so it errors, but it was allowed)

    // Grace over.
    await page.goto("/account");
    await page.getByRole("button", { name: "Simulate expiry" }).click();
    await expect(page.getByText("Your subscription has ended")).toBeVisible({ timeout: 15_000 });
    await page.goto("/guide");
    await page.getByRole("button", { name: "Start guide" }).click();
    await expect(page).toHaveURL(/\/locked$/);
    await expect(page.getByRole("heading", { name: "Your subscription has ended" })).toBeVisible();
    await page.goto("/map");
    await expect(page.getByRole("heading", { name: "Map" })).toBeAttached(); // still open

    // Offline: the phone still knows who it is and why it is locked.
    await context.setOffline(true);
    await gotoOffline(page, "/locked");
    await expect(page.getByRole("heading", { name: "Your subscription has ended" })).toBeVisible();
    await context.setOffline(false);

    await page.goto("/account");
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 15_000 });
    await page.goto("/account");
    await expect(page.getByText("Not signed in")).toBeVisible();
    expect(await storedToken(page)).toBeNull();
  });
});
