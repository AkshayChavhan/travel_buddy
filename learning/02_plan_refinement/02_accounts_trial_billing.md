# 02 · Accounts, 10-day trial and ₹50/month subscription

## What is about to happen

The user wants sign-up and login, a free trial of 10 days, then ₹50 per month. The first draft of the plan explicitly left user accounts out of v1, so this is a reversal, and `PLAN.md` is updated in every place that assumed "no accounts":

- Three new user stories (login, trial then pay, keep working offline across renewals).
- Architecture diagram gains auth, billing, and entitlement routes on the server and an entitlement gate on the phone.
- Tech stack gains Auth.js, Razorpay Subscriptions, and a signed-token library.
- A new section 6A with the business rules, the sign-up methods, the subscription lifecycle as a diagram, how the paywall works **offline**, and the money and compliance notes.
- New screens: Landing/Login, Account, Locked. Project structure gains the matching routes and folders.
- A new delivery phase (7, about 1.5 weeks) and renumbered later phases; total grows to about 10 weeks.
- Three new risk rows, a decision-log entry, and two new open questions (GST handling, refund policy).

## Why these choices

- **Auth.js over Clerk, Supabase Auth or Firebase.** It runs inside Next.js, costs nothing, stores users in our own Postgres, and keeps the project in one language and one deploy. Google plus email magic link covers almost everyone without SMS costs; phone OTP comes later.
- **Razorpay over Stripe.** The price is in rupees and the users are in India. Razorpay handles UPI AutoPay, which is how most Indians would pay ₹50 a month; Stripe India is the fallback.
- **Offline entitlement token.** The whole point of the app is working without network, so a paywall that phones home would break it. The server signs a small token saying "valid until <date>" (period end plus 3 days of grace); the phone verifies the signature with a bundled public key. It also means a renewal failing mid-trip never silences the guide.
- **Phase 7, not Phase 0.** Money should be wired up after the engine and packs are proven, but the settings table and a stubbed gate hook are created in Phase 0 so the later phase slots in without rewrites.

```
 trial ──10 days──▶ subscribe (Razorpay) ──▶ active ──▶ past_due (3-day grace) ──▶ locked
                              │                                                    ▲
                              └── no payment ──────────────────────────────────────┘
 phone: token {status, validUntil} in IndexedDB, checked offline before guide start
```

## What is now pending on the user

Six rows were added to `docs/PENDING.md`: GST inclusive or not, Razorpay account and keys, Google OAuth credentials, an email-sending key, policy page text, and a Postgres database. None of them blocks development: test mode, console-printed magic links, SQLite and "DRAFT" policy pages stand in until the rows are resolved.

## What I learned

- ₹50 is thin after fees. Razorpay takes about 2% plus GST, and if 18% GST is inside the ₹50 the net is about ₹42. That is why the GST question is the first pending row: it changes the Razorpay plan amount.
- Razorpay will not activate live payments without public Terms, Privacy and Refund pages, so those are part of the billing phase rather than launch polish.
- The entitlement token caps `validUntil` at 35 days. A user who sets their phone clock back can stretch a lapsed subscription by at most that, which is an acceptable leak for a ₹50 product and far simpler than online checks.

## Resolved

- **GST (pending row 1):** the user chose ₹50 inclusive. The customer pays exactly ₹50; ₹7.63 of it is GST, ₹42.37 is the price before tax, and Razorpay's fee comes out of that. The Razorpay plan is created for ₹50 and invoices show the split. Recorded in PLAN.md 6A.1 and 6A.5; open question removed.
