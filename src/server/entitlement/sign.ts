import { SignJWT } from "jose";
import type { Entitlement } from "@/lib/account/entitlement-rules";
import { ENTITLEMENT_ALG, getSigningKey } from "./keys";

// What the phone keeps. `exp` is validUntil, so a standard JWT check is the
// whole offline test; the other claims are for the Account screen.
export type EntitlementClaims = {
  sub: string; // user id
  email: string | null;
  status: Entitlement["status"];
  validUntil: number; // seconds since epoch, same as exp
  trialEndsAt: number;
  cancelAtPeriodEnd: boolean;
};

export async function signEntitlement(userId: string, email: string | null, e: Entitlement, now = new Date()): Promise<string> {
  const { key, kid } = await getSigningKey();
  const sec = (d: Date) => Math.floor(d.getTime() / 1000);
  return new SignJWT({ email, status: e.status, validUntil: sec(e.validUntil), trialEndsAt: sec(e.trialEndsAt), cancelAtPeriodEnd: e.cancelAtPeriodEnd })
    .setProtectedHeader({ alg: ENTITLEMENT_ALG, kid, typ: "JWT" })
    .setSubject(userId)
    .setIssuer("travel-buddy")
    .setAudience("travel-buddy-app")
    .setIssuedAt(sec(now))
    .setExpirationTime(Math.max(sec(e.validUntil), sec(now) + 60)) // a locked token still lasts a minute, so the phone can read why
    .sign(key);
}
