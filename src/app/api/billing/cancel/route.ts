import { auth } from "@/server/auth";
import { getDb } from "@/server/db";
import { cancelSubscription } from "@/server/billing/subscribe";

// POST → cancels at the end of the paid period.
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in" }, { status: 401 });
  const ok = await cancelSubscription(await getDb(), session.user.id);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "No subscription to cancel" }, { status: 404 });
}
