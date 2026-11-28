import { z } from "zod";
import { auth } from "@/server/auth";
import { getDb } from "@/server/db";
import { confirmCheckout } from "@/server/billing/subscribe";

const Body = z.object({ razorpay_payment_id: z.string(), razorpay_subscription_id: z.string(), razorpay_signature: z.string() });

// POST Checkout's success payload → 200 when the signature is Razorpay's.
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Bad payload" }, { status: 400 });
  const ok = await confirmCheckout(await getDb(), session.user.id, parsed.data);
  return ok ? Response.json({ ok: true }) : Response.json({ error: "Signature did not match" }, { status: 400 });
}
