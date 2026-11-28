import { importJWK, jwtVerify, type JWK } from "jose";
import type { TravelBuddyDB } from "@/lib/db/schema";
import type { EntitlementStatus } from "./entitlement-rules";
import { entitlementPublicJwk } from "./public-key";

// The phone's view of its own entitlement: a token in `kv`, verified offline.

export const ENTITLEMENT_KV_KEY = "account:entitlement";

export type PhoneEntitlement =
  | { kind: "anonymous" } // never signed in on this phone, or signed out
  | { kind: "expired"; userId: string; email: string | null; status: EntitlementStatus } // token past validUntil: refresh or pay
  | { kind: "ok"; userId: string; email: string | null; status: EntitlementStatus; validUntil: Date; trialEndsAt: Date; cancelAtPeriodEnd: boolean };

export type EntitlementClaims = { email?: string | null; status: EntitlementStatus; validUntil: number; trialEndsAt: number; cancelAtPeriodEnd?: boolean };

/** Verify a token with the public key. `now` is injectable for tests; the real check uses the phone clock, as the plan accepts. */
export async function verifyEntitlementToken(token: string, jwk: JWK = entitlementPublicJwk(), now = new Date()): Promise<PhoneEntitlement> {
  const key = await importJWK(jwk, "ES256");
  try {
    const { payload } = await jwtVerify(token, key, { issuer: "travel-buddy", audience: "travel-buddy-app", currentDate: now, clockTolerance: 60 });
    const c = payload as unknown as EntitlementClaims & { sub: string };
    const validUntil = new Date(c.validUntil * 1000);
    if (now.getTime() >= validUntil.getTime() || c.status === "locked") return { kind: "expired", userId: c.sub, email: c.email ?? null, status: c.status };
    return { kind: "ok", userId: c.sub, email: c.email ?? null, status: c.status, validUntil, trialEndsAt: new Date(c.trialEndsAt * 1000), cancelAtPeriodEnd: Boolean(c.cancelAtPeriodEnd) };
  } catch (e) {
    // Signature failures are "anonymous" (not ours); only a genuine expiry keeps the identity.
    if (e instanceof Error && e.name === "JWTExpired") {
      try {
        const [, body] = token.split(".");
        const c = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/"))) as EntitlementClaims & { sub: string };
        return { kind: "expired", userId: c.sub, email: c.email ?? null, status: c.status };
      } catch {
        return { kind: "anonymous" };
      }
    }
    return { kind: "anonymous" };
  }
}

export async function readEntitlement(db: TravelBuddyDB, now = new Date()): Promise<PhoneEntitlement> {
  const row = await db.kv.get(ENTITLEMENT_KV_KEY);
  if (!row || typeof row.value !== "string") return { kind: "anonymous" };
  return verifyEntitlementToken(row.value, undefined, now);
}

/** Fetch a fresh token when online and signed in. Quiet on any failure: the stored token stays. */
export async function refreshEntitlement(db: TravelBuddyDB, fetchFn: typeof fetch = fetch): Promise<PhoneEntitlement | null> {
  try {
    const res = await fetchFn("/api/entitlement", { cache: "no-store" });
    if (res.status === 401) {
      await db.kv.delete(ENTITLEMENT_KV_KEY); // signed out on the server: forget the token
      return { kind: "anonymous" };
    }
    if (!res.ok) return null;
    const { token } = (await res.json()) as { token: string };
    const verified = await verifyEntitlementToken(token);
    if (verified.kind === "anonymous") return null; // not our key: ignore
    await db.kv.put({ key: ENTITLEMENT_KV_KEY, value: token, updatedAt: new Date().toISOString() });
    return verified;
  } catch {
    return null; // offline
  }
}

export async function forgetEntitlement(db: TravelBuddyDB) {
  await db.kv.delete(ENTITLEMENT_KV_KEY);
}

/** What the gates ask. */
export function canUseGuide(e: PhoneEntitlement): boolean {
  return e.kind === "ok";
}
export function canDownload(e: PhoneEntitlement): boolean {
  return e.kind === "ok";
}
