# 03 · Trial, subscription and the offline entitlement token

## What is about to happen

The question every gate will ask is "may this phone start the guide right now?", and it must be answerable on a highway with no signal. PLAN 6A.4's answer is a signed token the phone keeps.

- **Subscription row** (`subscriptions`, migration 0002): one per user, with the Razorpay ids, a `status` as Razorpay reports it (`created`, `authenticated`, `active`, `pending`, `halted`, `cancelled`, `completed`, `expired`), `currentPeriodEnd` and `cancelAtPeriodEnd`. No row means "trial".
- **`computeEntitlement(user, subscription, now)`**, a pure function, turns that into what the app cares about: `status` (`trial` | `active` | `past_due` | `locked`), `validUntil`, and `trialEndsAt`. Rules from PLAN 6A.3: trial is 10 days from `users.createdAt`; `active` lasts to the period end plus a **3-day grace**; `pending`/`halted` (a failed charge) is `past_due` inside that grace and `locked` after; `cancelled` stays usable to the period end, no grace. `validUntil` is capped at 35 days ahead so a tampered clock cannot stretch it forever.
- **`GET /api/entitlement`**: signed in → a JWT (ES256, `jose`) with `sub` (user id), `status`, `validUntil`, `trialEndsAt`, `email`; `exp` is `validUntil`. The private key comes from `ENTITLEMENT_PRIVATE_JWK`; the matching public key is built into the app from `NEXT_PUBLIC_ENTITLEMENT_PUBLIC_JWK`. Without either, a committed **development pair** is used, and `scripts/entitlement-keys.mjs` prints a fresh pair for production (PENDING).
- **Phone side** (`src/lib/account/`): `refreshEntitlement()` fetches the token whenever online and stores it in `kv`; `readEntitlement()` verifies the stored token with the public key, offline, and reports `anonymous` (no token), `expired`, or the token's status; `useEntitlement()` is the live hook the gates and banners will use. Signing out deletes the token.

```
 users.createdAt ─┐
 subscriptions ───┼──▶ computeEntitlement ──▶ { status, validUntil } ──▶ SignJWT(ES256) ──▶ /api/entitlement
                  │                                                              │ online
 phone: kv["entitlement"] ◀──────────────────────────────────────────────────────┘
        └──▶ jwtVerify(public key) ──▶ gates: canStartGuide, canDownload   (no network needed)
```

## Why

- **A signature, not a flag.** A boolean in IndexedDB could be flipped in DevTools in five seconds. A token signed by the server with a key the phone does not have can only be *reused*, and only until `validUntil`.
- **Grace is in the token, not the gate.** The phone never has to know Razorpay's states; it reads one date. Changing the grace to 5 days is a server change and the next refresh.
- **The pure function is the spec.** Every transition in PLAN 6A.3 is one test case; the API route is three lines around it.
- **ES256 over HS256.** With HMAC the verifying key is the signing key, which would mean shipping the secret inside the app. An asymmetric pair lets the public key live in the bundle in the open.

## What I learned

- Verified with curl after signing in: `/api/entitlement` answers 401 anonymously and, signed in, a token whose header is `ES256` with `kid: dev-2026` and whose claims read `status: trial`, `validUntil` = sign-up + 10 days, `exp` equal to it. Eighteen unit tests pin every transition of PLAN 6A.3 to a date, including the one that matters most: a subscription that fails after day 3 of the trial does not fall back to the trial.
- A locked user's token is signed with a one-minute `exp` rather than none, so the phone can still read *who* is locked and say "your subscription ended" instead of "sign in".
- Killing the dev server with SIGKILL while PGlite was writing left its write-ahead log without a valid checkpoint ("could not locate a valid checkpoint record"); PGlite has no recovery tool, so the local data directory had to be deleted and reseeded. `npm run db:reset` now does that in one step, and the database opener no longer caches a failed open, which had been turning one bad start into a dead server. Stop the dev server gracefully.
- The new migration only applies when the database is opened, which happens once per server process: after `drizzle-kit generate`, restart the dev server, or the first query against the new table fails with "relation does not exist".
- `jose` runs the same ES256 code in Node and in the browser, so the phone-side verifier and the server-side signer share one test file.
