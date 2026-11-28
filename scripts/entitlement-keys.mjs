// Prints a fresh ES256 key pair for the entitlement token as two .env lines.
// Usage: node scripts/entitlement-keys.mjs >> .env   (then edit, never commit .env)
import { exportJWK, generateKeyPair } from "jose";
const { publicKey, privateKey } = await generateKeyPair("ES256", { extractable: true });
const kid = `k${new Date().toISOString().slice(0, 10).replaceAll("-", "")}`;
const pub = { ...(await exportJWK(publicKey)), kid };
const priv = { ...(await exportJWK(privateKey)), kid };
console.log(`NEXT_PUBLIC_ENTITLEMENT_PUBLIC_JWK='${JSON.stringify(pub)}'`);
console.log(`ENTITLEMENT_PRIVATE_JWK='${JSON.stringify(priv)}'`);
