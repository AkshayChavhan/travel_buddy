import { auth } from "@/server/auth";
import { getDb } from "@/server/db";
import { startSubscription } from "@/server/billing/subscribe";

// POST → { subscriptionId, keyId, mode } for Razorpay Checkout.
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in" }, { status: 401 });
  try {
    return Response.json(await startSubscription(await getDb(), session.user.id, session.user.email ?? null));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Could not start a subscription" }, { status: 502 });
  }
}
