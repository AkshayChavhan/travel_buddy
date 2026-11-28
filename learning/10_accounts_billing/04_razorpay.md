# 04 · Razorpay, in test mode and in fake mode

## What is about to happen

The money part, built so that it runs end to end on a laptop with no Razorpay account at all, and switches to the real thing by setting four variables.

- **Three modes**, picked by `billingMode()` from the environment: `fake` (no `RAZORPAY_KEY_ID`: an in-memory stand-in with the same interface), `test` (Razorpay test keys, `rzp_test_…`), `live`. PENDING row 2 covers the account.
- **`RazorpayClient`** (`src/server/billing/razorpay.ts`) talks to Razorpay's REST API with `fetch` and Basic auth: create a plan (₹50 monthly, amount in paise), create a subscription (120 cycles, i.e. 10 years, Razorpay's way of saying "until cancelled"), cancel at cycle end. `FakeRazorpay` returns `sub_fake_…` ids and remembers them, so the same code paths run without a network.
- **Signatures** (`signatures.ts`): Razorpay signs webhooks with HMAC-SHA256 of the raw body under the webhook secret, and Checkout's success callback with HMAC of `payment_id|subscription_id` under the key secret. Both are compared in constant time.
- **Webhooks** (`webhook.ts`): every event is stored in `webhook_events` keyed by Razorpay's event id *before* it is applied; a replay hits the primary key and is ignored. Then `subscription.authenticated` / `activated` / `charged` → `active` with the new period end, `pending` / `halted` → the same words (the entitlement rules turn them into `past_due`), `cancelled` / `completed` / `expired` → their words.
- **Routes**: `POST /api/billing/subscribe` (signed in → a subscription id and the public key id for Checkout), `POST /api/billing/confirm` (Checkout's success payload, signature checked, row marked `authenticated` with a provisional period end until the webhook confirms), `POST /api/billing/cancel`, `POST /api/razorpay/webhook`, and the dev-only `POST /api/dev/billing/simulate` that feeds a fake event through the real webhook applier so a developer or the e2e test can "pay".

```
 Account screen ──POST subscribe──▶ Razorpay (or fake) ──▶ subscriptions row: created
                ◀── { subscriptionId, keyId, mode } ──┘
 Checkout.js (test keys) ──success──▶ POST confirm (signature) ──▶ authenticated + period end
 Razorpay ──POST /api/razorpay/webhook (signature) ──▶ webhook_events (idempotent) ──▶ status + period end
 next /api/entitlement ──▶ token says active
```

## Why

- **A fake with the same interface, not a mocked `fetch`.** The routes, the tables and the status rules are what need exercising; Razorpay's HTTP shape is a thin layer we can trust to their docs. The fake keeps the whole product usable with zero keys, which the project rules require.
- **Store the event before applying it.** Razorpay retries webhooks and may deliver one twice; the table's primary key is the idempotency check, and the stored payload is the audit trail when a customer asks why they were charged.
- **The entitlement rules stay the only place that knows about grace.** The webhook applier writes Razorpay's words; `computeEntitlement` reads them. Two concerns, two files.
- **Confirm is provisional.** Checkout's callback proves the user authorised the mandate; the first charge and the real period end arrive by webhook seconds later. Marking the row `authenticated` with a 30-day placeholder means the user is never stuck on "trial" between the two.

## What I learned

- The whole money loop ran on the laptop with no Razorpay account: `POST /api/billing/subscribe` → `sub_fake_1_…` in fake mode; the dev simulator's `charged` event → `applied`; `/api/entitlement` then said `active` with `validUntil` 33 days out (30 from the event, 3 of grace added by the rules); a webhook with a wrong signature → 401; a correctly signed webhook for an unknown subscription → stored and `ignored`; cancel → `ok`. Twenty-four unit tests cover the same paths on an in-memory Postgres, including replaying an event id.
- Drizzle's `returning({ col })` does not type-check against the union of the PGlite and Neon database types ("expected 0 arguments"); the bare `returning()` does, and `.length` is all the code needed anyway.
- Razorpay signs the *raw* webhook body, so the route reads `req.text()` first and parses afterwards; re-serialising JSON would change whitespace and break every signature.
- Checkout's success callback and the webhook carry different proofs (key secret vs webhook secret) and arrive in either order; writing `authenticated` with a 30-day placeholder on confirm and letting `subscription.charged` overwrite the period end keeps the Account screen honest in both orders.
- The plan is created once per server process when `RAZORPAY_PLAN_ID` is unset; the `.env.example` comment says to pin the id after the first run so a test account does not accumulate identical plans.
