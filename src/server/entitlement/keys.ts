import { importJWK, type JWK, type CryptoKey } from "jose";
import { DEV_PRIVATE_JWK } from "./dev-private-key";

// The signing key: production's from the environment, otherwise the committed
// development key. The matching public key lives in src/lib/account.

export const ENTITLEMENT_ALG = "ES256";

let cached: Promise<{ key: CryptoKey; kid: string }> | null = null;

export function getSigningKey(): Promise<{ key: CryptoKey; kid: string }> {
  cached ??= (async () => {
    const raw = process.env.ENTITLEMENT_PRIVATE_JWK;
    const jwk = (raw ? (JSON.parse(raw) as JWK) : DEV_PRIVATE_JWK) as JWK;
    const key = (await importJWK(jwk, ENTITLEMENT_ALG)) as CryptoKey;
    return { key, kid: jwk.kid ?? "dev" };
  })();
  return cached;
}

export const usingDevKey = () => !process.env.ENTITLEMENT_PRIVATE_JWK;
