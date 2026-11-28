# 06 · Proving the account flow end to end

## What is about to happen

`tests/e2e/billing.spec.ts`, on the production build with `AUTH_DEV_LINKS=1` (set by the Playwright config for its server), walks the whole life of an account:

1. **Anonymous**: Home shows "Not signed in"; tapping Download on a pack sends the phone to `/login?next=/download`.
2. **Sign up** by email through the dev link; the phone lands on Download; Home's banner is gone (ten quiet trial days); Account reads "Free trial, 10 days left".
3. **Subscribe** (fake mode): Account reads "Subscribed", with the paid-until date.
4. **Failed charge**: the test controls feed `halted` with a period end in the past; Account reads "Payment failed" and the guide still starts (grace).
5. **Expiry**: `expired` with a period end ten days back; Start guide on the Guide screen lands on `/locked`; the Map tab still opens.
6. **Offline**: with the network off, Home still knows the account (the token in IndexedDB) and the Locked screen still explains itself.
7. **Sign out**: Account becomes "Not signed in" and the token is gone from IndexedDB.

Then the docs recheck: `ARCHITECTURE.md` gets the account layer and the four server tables, `PROJECT_FLOW.md` the sign-in → token → gate path, `README.md` the environment variables.

## Why

- **The life of an account is the test.** Each sub-task proved its piece with curl or unit tests; what nobody checked yet is that the pieces hand over to each other on real screens: a webhook changes a word on the Account screen, the gate reads the token the Account screen refreshed.
- **Fake mode is the point, not a compromise.** The test cannot have a Razorpay account either; the same fake that lets a developer work without keys lets the suite run on any machine.
- **Offline is asserted here too**, because the entire reason for the token design is a phone with no signal; a test that only ran online would not have tested the design.

## What I learned

- The first full run never started: the Playwright server's seed step found the dev database unreadable again, the same write-ahead-log corruption as in 10.3, this time from stopping the dev server. Two changes: the Playwright server now gets its own database (`PGLITE_DATA_DIR=.data/pglite-e2e`, deleted before each run, so tests also never touch a developer's local users), and the database opener closes PGlite on SIGINT and SIGTERM before the process exits, so the usual stops leave the files consistent.
- The second run started but five tests failed at once: Auth.js refused to run under `next start` ("MissingSecret": production needs `AUTH_SECRET`, which the Playwright server now sets to a test-only value), and the four older tests that download a pack were now stopped by the gate they had never met. `signInByEmail` in `tests/e2e/helpers.ts` is shared by all of them: a gate added in one topic changes what "download a pack" means in every earlier test, which is the point of keeping them.
- Third run: 11 of 11 in 2.1 minutes, with 231 unit tests alongside. The billing test walks sign-up, trial, subscribe, failed charge with the guide still allowed, expiry with the guide locked and the map open, the Locked screen offline, and sign-out leaving no token in IndexedDB.
- Two guide-session unit tests timed out while the production build and the browser suite were running next to them; alone they pass in under a second. Running the unit suite beside a build is a false alarm generator, not a signal.
