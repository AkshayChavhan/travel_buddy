import type { PhoneEntitlement } from "./entitlement";
import { DAY_MS } from "./entitlement-rules";

// The one place billing state becomes words. Banner, Account and Locked read it.

export type Tone = "none" | "info" | "warn" | "danger";
export type Action = "signin" | "subscribe" | "account" | null;

export type AccountSummary = {
  headline: string;
  detail: string;
  tone: Tone;
  action: Action;
  banner: boolean; // show on Home?
};

const dateOf = (d: Date) => d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
const daysLeft = (until: Date, now: Date) => Math.max(0, Math.ceil((until.getTime() - now.getTime()) / DAY_MS));

export function accountSummary(e: PhoneEntitlement, now = new Date()): AccountSummary {
  if (e.kind === "anonymous") {
    return { headline: "Not signed in", detail: "Sign in to download packs. Free for 10 days, then ₹50 a month.", tone: "info", action: "signin", banner: true };
  }
  if (e.kind === "expired") {
    if (e.status === "trial") return { headline: "Your free trial has ended", detail: "Subscribe for ₹50 a month to keep the guide and downloads. Your packs stay on the phone.", tone: "danger", action: "subscribe", banner: true };
    if (e.status === "past_due") return { headline: "Payment failed", detail: "The grace period is over. Update your payment on the Account screen to continue.", tone: "danger", action: "account", banner: true };
    return { headline: "Your subscription has ended", detail: "Subscribe again to keep the guide and downloads. Your packs stay on the phone.", tone: "danger", action: "subscribe", banner: true };
  }
  const left = daysLeft(e.validUntil, now);
  switch (e.status) {
    case "trial": {
      const soon = left <= 3;
      return {
        headline: soon ? `Trial ends in ${left} day${left === 1 ? "" : "s"}` : `Free trial, ${left} days left`,
        detail: soon ? "Subscribe now so the guide keeps working on your trip. ₹50 a month, cancel any time." : `Full access until ${dateOf(e.trialEndsAt)}. Then ₹50 a month, cancel any time.`,
        tone: soon ? "warn" : "info",
        action: "subscribe",
        banner: soon,
      };
    }
    case "past_due":
      return { headline: "Payment failed", detail: `The guide keeps working until ${dateOf(e.validUntil)} while the bank retries. Check your payment method.`, tone: "warn", action: "account", banner: true };
    case "active":
      return e.cancelAtPeriodEnd
        ? { headline: "Subscription ending", detail: `Access until ${dateOf(e.validUntil)}. Subscribe again any time.`, tone: "info", action: "subscribe", banner: false }
        : { headline: "Subscribed", detail: `₹50 a month. Paid up until ${dateOf(e.validUntil)}.`, tone: "none", action: null, banner: false };
    default:
      return { headline: "Locked", detail: "Subscribe to continue.", tone: "danger", action: "subscribe", banner: true };
  }
}
