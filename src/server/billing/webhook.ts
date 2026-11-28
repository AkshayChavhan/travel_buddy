import { eq } from "drizzle-orm";
import type { Db } from "@/server/db";
import { subscriptions, webhookEvents } from "@/server/db/schema";

// Apply one Razorpay webhook: store it (idempotent), then write Razorpay's
// status word and period end on the subscription row. Grace and lock are
// decided later by the entitlement rules, never here.

export type RazorpayWebhook = {
  event: string;
  payload?: { subscription?: { entity?: { id: string; status: string; current_end?: number | null; plan_id?: string } } };
};

export type ApplyResult = "applied" | "duplicate" | "ignored";

const SUBSCRIPTION_EVENTS = new Set([
  "subscription.authenticated",
  "subscription.activated",
  "subscription.charged",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.completed",
  "subscription.expired",
  "subscription.updated",
]);

export async function applyWebhookEvent(db: Db, eventId: string, body: RazorpayWebhook): Promise<ApplyResult> {
  const inserted = await db.insert(webhookEvents).values({ id: eventId, event: body.event, payload: body }).onConflictDoNothing().returning();
  if (inserted.length === 0) return "duplicate";

  const entity = body.payload?.subscription?.entity;
  if (!SUBSCRIPTION_EVENTS.has(body.event) || !entity) return "ignored";

  const periodEnd = entity.current_end ? new Date(entity.current_end * 1000) : undefined;
  const status = body.event === "subscription.charged" ? "active" : entity.status;
  const updated = await db
    .update(subscriptions)
    .set({ status, ...(periodEnd ? { currentPeriodEnd: periodEnd } : {}), cancelAtPeriodEnd: entity.status === "cancelled" ? true : undefined, updatedAt: new Date() })
    .where(eq(subscriptions.razorpaySubscriptionId, entity.id))
    .returning(); // no column list: the two drivers' types only agree on the bare form
  await db.update(webhookEvents).set({ applied: updated.length > 0 }).where(eq(webhookEvents.id, eventId));
  return updated.length > 0 ? "applied" : "ignored";
}
