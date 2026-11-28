import { eq } from "drizzle-orm";
import type { Db } from "@/server/db";
import { subscriptions, users, type SubscriptionRow, type UserRow } from "@/server/db/schema";
import { computeEntitlement, type Entitlement } from "@/lib/account/entitlement-rules";

export async function getUser(db: Db, userId: string): Promise<UserRow | null> {
  return (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0] ?? null;
}

export async function getSubscription(db: Db, userId: string): Promise<SubscriptionRow | null> {
  return (await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1))[0] ?? null;
}

/** The user's entitlement right now, or null if the user is gone. */
export async function entitlementFor(db: Db, userId: string, now = new Date()): Promise<{ user: UserRow; entitlement: Entitlement } | null> {
  const user = await getUser(db, userId);
  if (!user) return null;
  const sub = await getSubscription(db, userId);
  return { user, entitlement: computeEntitlement(user, sub, now) };
}
