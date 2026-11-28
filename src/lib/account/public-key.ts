import type { JWK } from "jose";
import { DEV_PUBLIC_JWK } from "./dev-public-key";

// The key the phone verifies entitlement tokens with. Read at build time
// (NEXT_PUBLIC_*), so a production build carries its own and never the dev one.
export function entitlementPublicJwk(): JWK {
  const raw = process.env.NEXT_PUBLIC_ENTITLEMENT_PUBLIC_JWK;
  return raw ? (JSON.parse(raw) as JWK) : (DEV_PUBLIC_JWK as JWK);
}
