// The billing rules as one pure function, shared by the server (to sign a
// token) and the tests. The phone never runs this; it reads the token.

export type EntitlementStatus = "trial" | "active" | "past_due" | "locked";

export type SubscriptionLike = {
  status: string; // Razorpay's word
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
} | null;

export type Entitlement = {
  status: EntitlementStatus;
  validUntil: Date; // the guide and downloads work until this moment
  trialEndsAt: Date;
  cancelAtPeriodEnd: boolean;
};

export const TRIAL_DAYS = 10;
export const GRACE_DAYS = 3;
export const MAX_TOKEN_DAYS = 35; // PLAN 6A.4: a tampered clock cannot stretch a token past this
export const DAY_MS = 24 * 60 * 60 * 1000;

export function computeEntitlement(user: { createdAt: Date }, sub: SubscriptionLike, now = new Date()): Entitlement {
  const trialEndsAt = new Date(user.createdAt.getTime() + TRIAL_DAYS * DAY_MS);
  const cap = new Date(now.getTime() + MAX_TOKEN_DAYS * DAY_MS);
  const capped = (d: Date) => (d.getTime() > cap.getTime() ? cap : d);
  const cancelAtPeriodEnd = Boolean(sub?.cancelAtPeriodEnd || sub?.status === "cancelled");

  // Any subscription that reached a paid period (whatever Razorpay calls it
  // now: active, halted, cancelled, expired…) decides from here on; the trial
  // is never reused once money was involved. "created" with no period is a
  // Checkout that was never completed, so the trial still rules.
  if (sub && sub.currentPeriodEnd && sub.status !== "created") {
    const periodEnd = sub.currentPeriodEnd;
    const withGrace = sub.status === "cancelled" || sub.status === "completed" ? periodEnd : new Date(periodEnd.getTime() + GRACE_DAYS * DAY_MS);
    if (now.getTime() < withGrace.getTime()) {
      const failing = sub.status === "pending" || sub.status === "halted";
      return { status: failing ? "past_due" : "active", validUntil: capped(withGrace), trialEndsAt, cancelAtPeriodEnd };
    }
    // Paid time is over; the trial cannot be reused once a subscription existed.
    return { status: "locked", validUntil: now, trialEndsAt, cancelAtPeriodEnd };
  }

  // No usable subscription: the trial decides.
  if (now.getTime() < trialEndsAt.getTime()) return { status: "trial", validUntil: capped(trialEndsAt), trialEndsAt, cancelAtPeriodEnd };
  return { status: "locked", validUntil: now, trialEndsAt, cancelAtPeriodEnd };
}
