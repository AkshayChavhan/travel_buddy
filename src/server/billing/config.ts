// Razorpay settings. Without a key id the app runs in "fake" mode: the same
// routes and tables, an in-memory stand-in for Razorpay (docs/PENDING.md row 2).

export type BillingMode = "fake" | "test" | "live";

export const PLAN_AMOUNT_PAISE = 5_000; // ₹50, GST inclusive (PLAN 6A.5)
export const PLAN_NAME = "Travel Buddy monthly";
export const PLAN_DESCRIPTION = "Spoken travel guide, all packs, cancel any time. ₹50 per month including GST.";

export function billingMode(): BillingMode {
  const id = process.env.RAZORPAY_KEY_ID;
  if (!id) return "fake";
  return id.startsWith("rzp_live_") ? "live" : "test";
}

export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID ?? "rzp_test_fake";
export const razorpayKeySecret = () => process.env.RAZORPAY_KEY_SECRET ?? "fake-key-secret";
export const razorpayWebhookSecret = () => process.env.RAZORPAY_WEBHOOK_SECRET ?? "fake-webhook-secret";
