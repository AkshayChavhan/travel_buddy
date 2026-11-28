// The development entitlement PUBLIC key (ES256). Safe to ship: it only
// verifies. Production sets NEXT_PUBLIC_ENTITLEMENT_PUBLIC_JWK and the
// matching ENTITLEMENT_PRIVATE_JWK (docs/PENDING.md); until then tokens are
// signed with the dev private key in src/server/entitlement/dev-private-key.ts.
export const DEV_PUBLIC_JWK = {
  "kty": "EC",
  "x": "yJSySjIFtBClIfniebrVoq6b7gKDCHmodrVwl0N5imM",
  "y": "lBB1fyvYw1N3rUKXjzy9Yijgx6yyt2BvsiUNOU_dtPg",
  "crv": "P-256",
  "kid": "dev-2026"
} as const;
