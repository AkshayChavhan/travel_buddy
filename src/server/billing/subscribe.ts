import { eq } from "drizzle-orm";
import type { Db } from "@/server/db";
import { subscriptions } from "@/server/db/schema";
import { billingMode, razorpayKeyId, razorpayKeySecret } from "./config";
import { getRazorpay, type RazorpayLike } from "./razorpay";
import { verifyCheckoutSignature } from "./signatures";

// The user-facing billing actions behind the Account screen.

let planId: string | null = process.env.RAZORPAY_PLAN_ID ?? null;

async function ensurePlan(rzp: RazorpayLike): Promise<string> {
  // Created once per server process when not configured; set RAZORPAY_PLAN_ID
  // after the first run so test and live accounts do not collect duplicates.
  planId ??= (await rzp.createPlan()).id;
  return planId;
}

export type SubscribeResult = { subscriptionId: string; keyId: string; mode: ReturnType<typeof billingMode> };

/** A subscription the Checkout can authorise: the user's unfinished one, or a new one. */
export async function startSubscription(db: Db, userId: string, email: string | null, rzp: RazorpayLike = getRazorpay()): Promise<SubscribeResult> {
  const existing = (await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1))[0];
  const reusable = existing?.razorpaySubscriptionId && ["created", "authenticated", "active", "pending"].includes(existing.status);
  if (reusable) return { subscriptionId: existing.razorpaySubscriptionId!, keyId: razorpayKeyId(), mode: billingMode() };

  const plan = await ensurePlan(rzp);
  const sub = await rzp.createSubscription(plan, { userId, email: email ?? "" });
  await db
    .insert(subscriptions)
    .values({ userId, razorpaySubscriptionId: sub.id, planId: plan, status: sub.status })
    .onConflictDoUpdate({ target: subscriptions.userId, set: { razorpaySubscriptionId: sub.id, planId: plan, status: sub.status, currentPeriodEnd: null, cancelAtPeriodEnd: false, updatedAt: new Date() } });
  return { subscriptionId: sub.id, keyId: razorpayKeyId(), mode: billingMode() };
}

export type CheckoutPayload = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };

/** Checkout succeeded on the phone: check the signature, mark the row until the webhook lands. */
export async function confirmCheckout(db: Db, userId: string, p: CheckoutPayload, now = new Date()): Promise<boolean> {
  const row = (await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1))[0];
  if (!row || row.razorpaySubscriptionId !== p.razorpay_subscription_id) return false;
  const ok = billingMode() === "fake" ? p.razorpay_signature === "fake" : verifyCheckoutSignature(p.razorpay_payment_id, p.razorpay_subscription_id, p.razorpay_signature, razorpayKeySecret());
  if (!ok) return false;
  // Provisional 30-day period; the subscription.charged webhook sets the real one.
  await db.update(subscriptions).set({ status: "authenticated", currentPeriodEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), updatedAt: now }).where(eq(subscriptions.id, row.id));
  return true;
}

/** Cancel at the end of the paid period: the user keeps what they paid for. */
export async function cancelSubscription(db: Db, userId: string, rzp: RazorpayLike = getRazorpay()): Promise<boolean> {
  const row = (await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1))[0];
  if (!row?.razorpaySubscriptionId) return false;
  await rzp.cancelSubscription(row.razorpaySubscriptionId, true);
  await db.update(subscriptions).set({ cancelAtPeriodEnd: true, updatedAt: new Date() }).where(eq(subscriptions.id, row.id));
  return true;
}
