import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { computeEntitlement, DAY_MS } from "@/lib/account/entitlement-rules";
import { canUseGuide, ENTITLEMENT_KV_KEY, forgetEntitlement, readEntitlement, refreshEntitlement, verifyEntitlementToken } from "@/lib/account/entitlement";
import { DEV_PUBLIC_JWK } from "@/lib/account/dev-public-key";
import { signEntitlement } from "@/server/entitlement/sign";
import { createTestDb } from "@/server/db";
import { subscriptions, users } from "@/server/db/schema";
import { entitlementFor } from "@/server/entitlement/repo";

const t0 = new Date("2026-12-01T10:00:00Z");
const days = (n: number) => new Date(t0.getTime() + n * DAY_MS);
const user = { createdAt: t0 };

describe("computeEntitlement (PLAN 6A.3)", () => {
  it("trial for 10 days from sign-up, then locked", () => {
    expect(computeEntitlement(user, null, days(0))).toMatchObject({ status: "trial", validUntil: days(10), trialEndsAt: days(10) });
    expect(computeEntitlement(user, null, days(9.9)).status).toBe("trial");
    expect(computeEntitlement(user, null, days(10)).status).toBe("locked");
  });
  it("active: paid until period end plus 3 days of grace", () => {
    const sub = { status: "active", currentPeriodEnd: days(30), cancelAtPeriodEnd: false };
    expect(computeEntitlement(user, sub, days(5))).toMatchObject({ status: "active", validUntil: days(33) });
    expect(computeEntitlement(user, sub, days(32.9)).status).toBe("active");
    expect(computeEntitlement(user, sub, days(33)).status).toBe("locked");
  });
  it("a failed charge is past_due inside the grace, locked after, and never falls back to trial", () => {
    const sub = { status: "halted", currentPeriodEnd: days(5), cancelAtPeriodEnd: false };
    expect(computeEntitlement(user, sub, days(6))).toMatchObject({ status: "past_due", validUntil: days(8) });
    expect(computeEntitlement(user, sub, days(8.1)).status).toBe("locked"); // still inside the 10-day trial window, but a subscription existed
  });
  it("cancelled keeps working to the period end with no grace", () => {
    const sub = { status: "cancelled", currentPeriodEnd: days(20), cancelAtPeriodEnd: false };
    expect(computeEntitlement(user, sub, days(15))).toMatchObject({ status: "active", validUntil: days(20), cancelAtPeriodEnd: true });
    expect(computeEntitlement(user, sub, days(20)).status).toBe("locked");
  });
  it("a token never reaches more than 35 days ahead", () => {
    const sub = { status: "active", currentPeriodEnd: days(400), cancelAtPeriodEnd: false };
    expect(computeEntitlement(user, sub, days(0)).validUntil).toEqual(days(35));
  });
  it("an expired subscription locks even inside the original trial window", () => {
    const sub = { status: "expired", currentPeriodEnd: days(-10), cancelAtPeriodEnd: false };
    expect(computeEntitlement(user, sub, days(2)).status).toBe("locked");
  });
  it("a created-but-unpaid subscription leaves the trial in charge", () => {
    expect(computeEntitlement(user, { status: "created", currentPeriodEnd: null, cancelAtPeriodEnd: false }, days(1)).status).toBe("trial");
  });
});

describe("entitlement token", () => {
  it("round-trips through the dev key pair and reports the claims", async () => {
    const e = computeEntitlement(user, null, days(1));
    const token = await signEntitlement("u1", "a@b.c", e, days(1));
    const v = await verifyEntitlementToken(token, DEV_PUBLIC_JWK, days(2));
    expect(v).toMatchObject({ kind: "ok", userId: "u1", email: "a@b.c", status: "trial", validUntil: days(10), trialEndsAt: days(10) });
    expect(canUseGuide(v)).toBe(true);
  });
  it("is expired after validUntil, keeping the identity so the screen can say why", async () => {
    const token = await signEntitlement("u1", null, computeEntitlement(user, null, days(1)), days(1));
    const v = await verifyEntitlementToken(token, DEV_PUBLIC_JWK, days(11));
    expect(v).toMatchObject({ kind: "expired", userId: "u1", status: "trial" });
    expect(canUseGuide(v)).toBe(false);
  });
  it("a locked status is never ok, even inside the token's minute of life", async () => {
    const token = await signEntitlement("u1", null, computeEntitlement(user, null, days(12)), days(12));
    expect((await verifyEntitlementToken(token, DEV_PUBLIC_JWK, days(12))).kind).toBe("expired");
  });
  it("rejects a tampered or foreign token as anonymous", async () => {
    const token = await signEntitlement("u1", null, computeEntitlement(user, null, days(1)), days(1));
    const [h, p, s] = token.split(".");
    const forged = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
    forged.status = "active";
    forged.validUntil += 10_000_000;
    const p2 = btoa(JSON.stringify(forged)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect((await verifyEntitlementToken(`${h}.${p2}.${s}`, DEV_PUBLIC_JWK, days(2))).kind).toBe("anonymous");
    expect((await verifyEntitlementToken("not.a.jwt", DEV_PUBLIC_JWK, days(2))).kind).toBe("anonymous");
  });
});

describe("phone-side store", () => {
  const db = new TravelBuddyDB(`ent-${Math.random()}`);
  afterAll(() => db.delete());
  it("refresh stores a good token, 401 forgets it, offline keeps it", async () => {
    expect((await readEntitlement(db)).kind).toBe("anonymous");
    const token = await signEntitlement("u1", "a@b.c", computeEntitlement({ createdAt: new Date() }, null));
    const ok = (async () => Response.json({ token })) as unknown as typeof fetch;
    expect((await refreshEntitlement(db, ok))?.kind).toBe("ok");
    expect((await readEntitlement(db))).toMatchObject({ kind: "ok", userId: "u1" });
    const offline = (async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch;
    expect(await refreshEntitlement(db, offline)).toBeNull();
    expect((await readEntitlement(db)).kind).toBe("ok");
    const signedOut = (async () => new Response("", { status: 401 })) as unknown as typeof fetch;
    expect((await refreshEntitlement(db, signedOut))?.kind).toBe("anonymous");
    expect(await db.kv.get(ENTITLEMENT_KV_KEY)).toBeUndefined();
    await forgetEntitlement(db);
  });
});

describe("entitlementFor on the server database", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    db = await createTestDb();
  }, 30_000);
  afterAll(() => db.$client.close());
  it("joins user and subscription", async () => {
    const [u] = await db.insert(users).values({ email: "x@y.z", createdAt: t0 }).returning();
    expect((await entitlementFor(db, u.id, days(1)))?.entitlement.status).toBe("trial");
    await db.insert(subscriptions).values({ userId: u.id, status: "active", currentPeriodEnd: days(30) });
    expect((await entitlementFor(db, u.id, days(12)))?.entitlement).toMatchObject({ status: "active", validUntil: days(33) });
    expect(await entitlementFor(db, "nobody", days(1))).toBeNull();
  });
});
