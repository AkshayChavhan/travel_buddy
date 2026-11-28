import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/server/auth";
import { devLinksEnabled } from "@/server/auth/dev-links";
import { getDb } from "@/server/db";
import { subscriptions } from "@/server/db/schema";
import { applyWebhookEvent } from "@/server/billing/webhook";

const Body = z.object({ event: z.enum(["activated", "charged", "halted", "cancelled", "expired"]), daysAhead: z.number().int().min(-60).max(400).optional() });

// GET → 200 when the simulator exists, so the Account screen can show its
// test controls on the server it actually runs on.
export async function GET() {
  await connection();
  return devLinksEnabled() ? Response.json({ enabled: true }) : new Response("Not found", { status: 404 });
}

// POST { event } → feeds a Razorpay-shaped event for the signed-in user's
// subscription through the real webhook applier. Dev and tests only
// (AUTH_DEV_LINKS=1); there is no Razorpay to send real ones in fake mode.
export async function POST(req: Request) {
  if (!devLinksEnabled()) return new Response("Not found", { status: 404 });
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad payload" }, { status: 400 });
  const db = await getDb();
  const row = (await db.select().from(subscriptions).where(eq(subscriptions.userId, session.user.id)).limit(1))[0];
  if (!row?.razorpaySubscriptionId) return Response.json({ error: "Subscribe first" }, { status: 404 });
  const days = parsed.data.daysAhead ?? 30;
  const status = { activated: "active", charged: "active", halted: "halted", cancelled: "cancelled", expired: "expired" }[parsed.data.event];
  const result = await applyWebhookEvent(db, `evt_dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, {
    event: `subscription.${parsed.data.event}`,
    payload: { subscription: { entity: { id: row.razorpaySubscriptionId, status, current_end: Math.floor(Date.now() / 1000) + days * 86_400 } } },
  });
  return Response.json({ result });
}
