# 05 · Account, Locked, the banner and the gates

## What is about to happen

The pieces from 10.1 to 10.4 become screens, and the two actions the plan says must be gated get their gate.

- `lib/account/summary.ts` — one pure function, `accountSummary(entitlement, now)`, that turns the phone's entitlement into words: headline, detail, a tone (`none`, `info`, `warn`, `danger`) and the one action that makes sense (`signin`, `subscribe`, `account`, or none). The banner and the Account screen both read it, so they can never disagree.
- **Trial banner** on Home: nothing while all is well, "Sign in to download packs, free for 10 days" when anonymous, "Trial ends in 2 days" from day 8 (PLAN 6A.3), "Payment failed, guide works until …" while past due, "Subscribe to continue" once locked. Each is a link to the right place.
- **Account screen** (the tab's placeholder goes): who you are, your status in plain words, and the buttons: **Subscribe ₹50/month** (fake mode: confirms directly; test/live: opens Razorpay Checkout with the subscription id and confirms on success), **Cancel at period end**, **Sign out** (forgets the entitlement token first, so the phone is anonymous at once), links to Terms, Privacy, Refunds. With `AUTH_DEV_LINKS=1` the server answers a probe and the screen shows **test controls** that feed the simulator: charge, failed charge, expire.
- **Locked screen**: why (trial over, payment failed past grace, subscription ended), what still works (downloaded packs, reading), and the way out (Account).
- **Gates** (`lib/account/gate.ts`): `useGate().require(next)` answers true when the token says ok; otherwise it sends an anonymous phone to `/login?next=…` and a signed-in but expired one to `/locked`, and answers false. The Download screen asks it before any pack download; the Guide asks it on **Start guide**. The demo drive stays open, as the plan says.
- **Policy pages**: `/terms`, `/privacy`, `/refunds`, plain pages marked DRAFT for the user to approve or replace (PENDING row 5); Razorpay activation needs them public.

```
 useEntitlement ──▶ accountSummary ──▶ TrialBanner (Home) · AccountPanel (status, buttons) · LockedPage
                └──▶ useGate.require("/download") ──ok──▶ download   ──anonymous──▶ /login?next   ──expired──▶ /locked
```

## Why

- **Words from one function.** Billing copy is where products contradict themselves ("active" on one screen, "locked" on another). A single summary function with a unit test per state prevents that.
- **Gates on actions, not on screens.** The plan locks *starting a guide* and *downloading packs*; reading places, the map and settings must keep working for someone whose card failed on a mountain road. So the gate is called where those two actions begin, and nowhere else.
- **Sign-out forgets the token on the phone.** The server session cookie is gone after `signOut`, but the entitlement token in IndexedDB would otherwise keep the gates open until it expired; forgetting it first closes that door.
- **The dev probe is a request, not a build-time flag.** With Cache Components, a page that read `AUTH_DEV_LINKS` at render would bake the build machine's value in; asking `/api/dev/billing` at runtime reflects the server it is actually running on.

## What I learned

- Walked the account's life in the browser pane: signed out, tapping Download on a region pack lands on `/login?next=/download`; after the dev link, Account reads "Free trial, 10 days left · Full access until 8 Dec"; Subscribe (fake mode) turns it into "Subscribed · Paid up until 31 Dec" with Cancel at period end; "Simulate failed charge" gives "Payment failed · The guide keeps working until 30 Nov while the bank retries"; "Simulate expiry" gives "Your subscription has ended", and Start guide then lands on `/locked`.
- **Two bugs found by walking it, both fixed with a test:**
  - The first tap on Download bounced to the login page and straight back. The browser still had a session cookie for the user I had deleted with the database reset, and the login page treated any session as "signed in". Sessions are JWT cookies, so a deleted account (or a reset dev database) leaves a valid cookie behind; the login gate now also checks that the user row exists.
  - After "Simulate expiry" the Account screen said "Free trial, 10 days left": `expired` was not in the list of Razorpay states that end the trial for good, so a user whose subscription expired inside the original 10-day window got the trial back. The rule is now "any subscription that ever had a paid period decides; only an unfinished Checkout leaves the trial in charge".
- The Account screen asks `/api/dev/billing` whether test controls exist rather than reading the environment at render: with Cache Components a prerendered page would bake in the build machine's value, and the Playwright server sets the variable at run time.
- `signOut({ redirectTo })` from `next-auth/react` clears the cookie; forgetting the entitlement token in IndexedDB first is what makes the phone anonymous at once rather than at the token's expiry.
