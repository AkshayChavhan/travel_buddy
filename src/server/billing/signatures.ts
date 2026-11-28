import { createHmac, timingSafeEqual } from "node:crypto";

// Razorpay's two signatures, both HMAC-SHA256 in hex.

export function hmacHex(secret: string, message: string): string {
  return createHmac("sha256", secret).update(message).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a, "utf8");
  const y = Buffer.from(b, "utf8");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Webhook: X-Razorpay-Signature over the raw request body. */
export function verifyWebhookSignature(rawBody: string, signature: string | null, secret: string): boolean {
  return Boolean(signature) && safeEqual(hmacHex(secret, rawBody), signature!);
}

/** Checkout success: signature over "<payment_id>|<subscription_id>" under the key secret. */
export function verifyCheckoutSignature(paymentId: string, subscriptionId: string, signature: string, keySecret: string): boolean {
  return safeEqual(hmacHex(keySecret, `${paymentId}|${subscriptionId}`), signature);
}
