// DEVELOPMENT ONLY. A committed private key means anyone can mint tokens
// that this build's public key accepts, which is fine for a laptop and for
// tests and useless against a production build that uses its own pair.
export const DEV_PRIVATE_JWK = {
  "kty": "EC",
  "x": "yJSySjIFtBClIfniebrVoq6b7gKDCHmodrVwl0N5imM",
  "y": "lBB1fyvYw1N3rUKXjzy9Yijgx6yyt2BvsiUNOU_dtPg",
  "crv": "P-256",
  "d": "fEUFStH4hbLhWYMtcnr5JYCfXVG0qb2_3pXFsIcVbtc",
  "kid": "dev-2026"
} as const;
