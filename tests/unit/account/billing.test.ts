import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db";
import { subscriptions, users, webhookEvents } from "@/server/db/schema";
import { hmacHex, verifyCheckoutSignature, verifyWebhookSignature } from "@/server/billing/signatures";
import { FakeRazorpay, RazorpayClient } from "@/server/billing/razorpay";
import { applyWebhookEvent } from "@/server/billing/webhook";
import { cancelSubscription, confirmCheckout, startSubscription } from "@/server/billing/subscribe";
import { entitlementFor } from "@/server/entitlement/repo";
import { eq } from "drizzle-orm";

describe("signatures", () => {
  it("verifies Razorpay's HMAC-SHA256 hex signatures and rejects the rest", () => {
    const body = '{"event":"subscription.activated"}';
    const sig = hmacHex("whsec", body);
    expect(verifyWebhookSignature(body, sig, "whsec")).toBe(true);
    expect(verifyWebhookSignature(body, sig, "other")).toBe(false);
    expect(verifyWebhookSignature(body + " ", sig, "whsec")).toBe(false);
    expect(verifyWebhookSignature(body, null, "whsec")).toBe(false);
    const cs = hmacHex("keysecret", "pay_1|sub_1");
    expect(verifyCheckoutSignature("pay_1", "sub_1", cs, "keysecret")).toBe(true);
    expect(verifyCheckoutSignature("pay_2", "sub_1", cs, "keysecret")).toBe(false);
  });
});

describe("RazorpayClient", () => {
  it("sends Basic auth and the plan shape Razorpay expects", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchFn = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return Response.json({ id: "plan_1" }); }) as unknown as typeof fetch;
    const c = new RazorpayClient("rzp_test_k", "s", fetchFn);
    expect(await c.createPlan()).toEqual({ id: "plan_1" });
    expect(calls[0].url).toBe("https://api.razorpay.com/v1/plans");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from("rzp_test_k:s").toString("base64")}`);
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({ period: "monthly", interval: 1, item: { amount: 5000, currency: "INR" } });
    const bad = (async () => new Response("nope", { status: 401 })) as unknown as typeof fetch;
    await expect(new RazorpayClient("k", "s", bad).createPlan()).rejects.toThrow(/401/);
  });
});

describe("subscriptions and webhooks on the server database", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  let userId: string;
  const rzp = new FakeRazorpay();
  beforeAll(async () => {
    db = await createTestDb();
    userId = (await db.insert(users).values({ email: "pay@example.com" }).returning())[0].id;
  }, 30_000);
  afterAll(() => db.$client.close());

  it("start creates a row in fake mode and reuses it while unfinished", async () => {
    const a = await startSubscription(db, userId, "pay@example.com", rzp);
    expect(a.subscriptionId).toMatch(/^sub_fake_/);
    expect(a.mode).toBe("fake");
    const b = await startSubscription(db, userId, "pay@example.com", rzp);
    expect(b.subscriptionId).toBe(a.subscriptionId);
    expect((await entitlementFor(db, userId))?.entitlement.status).toBe("trial"); // created, unpaid: trial still rules
  });

  it("confirm needs the right subscription and signature, then marks it authenticated", async () => {
    const row = (await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)))[0];
    expect(await confirmCheckout(db, userId, { razorpay_payment_id: "pay_1", razorpay_subscription_id: "sub_other", razorpay_signature: "fake" })).toBe(false);
    expect(await confirmCheckout(db, userId, { razorpay_payment_id: "pay_1", razorpay_subscription_id: row.razorpaySubscriptionId!, razorpay_signature: "wrong" })).toBe(false);
    expect(await confirmCheckout(db, userId, { razorpay_payment_id: "pay_1", razorpay_subscription_id: row.razorpaySubscriptionId!, razorpay_signature: "fake" })).toBe(true);
    expect((await entitlementFor(db, userId))?.entitlement.status).toBe("active");
  });

  it("webhooks are stored once, applied in order, and drive the entitlement", async () => {
    const row = (await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)))[0];
    const id = row.razorpaySubscriptionId!;
    const end = Math.floor(Date.now() / 1000) + 25 * 86_400;
    const charged = { event: "subscription.charged", payload: { subscription: { entity: { id, status: "active", current_end: end } } } };
    expect(await applyWebhookEvent(db, "evt_1", charged)).toBe("applied");
    expect(await applyWebhookEvent(db, "evt_1", charged)).toBe("duplicate");
    expect((await db.select().from(webhookEvents)).length).toBe(1);
    const ent = (await entitlementFor(db, userId))!.entitlement;
    expect(ent.status).toBe("active");
    expect(ent.validUntil.getTime()).toBe((end + 3 * 86_400) * 1000); // grace added by the rules, not the webhook

    expect(await applyWebhookEvent(db, "evt_2", { event: "subscription.halted", payload: { subscription: { entity: { id, status: "halted", current_end: end } } } })).toBe("applied");
    expect((await entitlementFor(db, userId))?.entitlement.status).toBe("past_due");

    expect(await applyWebhookEvent(db, "evt_3", { event: "subscription.cancelled", payload: { subscription: { entity: { id, status: "cancelled", current_end: end } } } })).toBe("applied");
    expect((await entitlementFor(db, userId))?.entitlement).toMatchObject({ status: "active", cancelAtPeriodEnd: true });

    expect(await applyWebhookEvent(db, "evt_4", { event: "payment.captured", payload: {} })).toBe("ignored");
    expect(await applyWebhookEvent(db, "evt_5", { event: "subscription.charged", payload: { subscription: { entity: { id: "sub_unknown", status: "active", current_end: end } } } })).toBe("ignored");
  });

  it("cancel asks Razorpay to stop at the cycle end and flags the row", async () => {
    expect(await cancelSubscription(db, userId, rzp)).toBe(true);
    expect((await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)))[0].cancelAtPeriodEnd).toBe(true);
    expect(await cancelSubscription(db, "nobody", rzp)).toBe(false);
  });
});
