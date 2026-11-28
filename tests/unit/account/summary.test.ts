import { describe, expect, it } from "vitest";
import { accountSummary } from "@/lib/account/summary";
import { DAY_MS } from "@/lib/account/entitlement-rules";

const now = new Date("2026-12-05T10:00:00Z");
const d = (n: number) => new Date(now.getTime() + n * DAY_MS);
const ok = (status: "trial" | "active" | "past_due", until: number, extra: Partial<{ cancelAtPeriodEnd: boolean }> = {}) =>
  ({ kind: "ok" as const, userId: "u", email: "a@b.c", status, validUntil: d(until), trialEndsAt: d(until), cancelAtPeriodEnd: false, ...extra });

describe("accountSummary", () => {
  it("anonymous invites sign-in on the banner", () => {
    expect(accountSummary({ kind: "anonymous" }, now)).toMatchObject({ action: "signin", banner: true, tone: "info" });
  });
  it("trial is quiet until the last three days", () => {
    expect(accountSummary(ok("trial", 7), now)).toMatchObject({ headline: "Free trial, 7 days left", banner: false, tone: "info" });
    expect(accountSummary(ok("trial", 3), now)).toMatchObject({ headline: "Trial ends in 3 days", banner: true, tone: "warn", action: "subscribe" });
    expect(accountSummary(ok("trial", 0.5), now).headline).toBe("Trial ends in 1 day");
  });
  it("active is silent, cancelling is informational, past due warns", () => {
    expect(accountSummary(ok("active", 20), now)).toMatchObject({ headline: "Subscribed", tone: "none", action: null, banner: false });
    expect(accountSummary(ok("active", 20, { cancelAtPeriodEnd: true }), now)).toMatchObject({ headline: "Subscription ending", banner: false, action: "subscribe" });
    expect(accountSummary(ok("past_due", 2), now)).toMatchObject({ headline: "Payment failed", tone: "warn", action: "account", banner: true });
  });
  it("expired says why", () => {
    expect(accountSummary({ kind: "expired", userId: "u", email: null, status: "trial" }, now).headline).toBe("Your free trial has ended");
    expect(accountSummary({ kind: "expired", userId: "u", email: null, status: "past_due" }, now)).toMatchObject({ headline: "Payment failed", action: "account" });
    expect(accountSummary({ kind: "expired", userId: "u", email: null, status: "active" }, now).headline).toBe("Your subscription has ended");
    expect(accountSummary({ kind: "expired", userId: "u", email: null, status: "locked" }, now).action).toBe("subscribe");
  });
});
