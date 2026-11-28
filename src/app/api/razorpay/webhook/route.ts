import { getDb } from "@/server/db";
import { razorpayWebhookSecret } from "@/server/billing/config";
import { verifyWebhookSignature } from "@/server/billing/signatures";
import { applyWebhookEvent, type RazorpayWebhook } from "@/server/billing/webhook";

// Razorpay → us. The raw body is what the signature covers, so it is read
// as text first and parsed after the check. Always 200 once verified:
// Razorpay retries anything else, and duplicates are harmless.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"), razorpayWebhookSecret())) {
    return Response.json({ error: "Bad signature" }, { status: 401 });
  }
  const eventId = req.headers.get("x-razorpay-event-id") ?? `nohdr_${await digest(raw)}`;
  const body = JSON.parse(raw) as RazorpayWebhook;
  const result = await applyWebhookEvent(await getDb(), eventId, body);
  return Response.json({ result });
}

async function digest(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}
