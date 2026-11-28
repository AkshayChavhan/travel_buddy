# Pending

Things that only the user can provide or decide. Work never stops for these: a placeholder, stub or default is used and the row is added here. The user resolves the row when convenient; the follow-up commit that removes the placeholder is linked in the last column.

Status values: `Open`, `Resolved`.

| # | Added | Topic | What is needed | Why | How to resolve | Done meanwhile | Status / follow-up |
|---|-------|-------|----------------|-----|----------------|----------------|--------------------|
| 1 | 2026-11-28 | 10_accounts_billing | Decide: is ₹50 inclusive of 18% GST (net ₹42.37) or ₹50 + GST (₹59 charged)? | Sets the Razorpay plan amount and what the price label says | Reply with "inclusive" or "plus GST" | Plan assumes ₹50 inclusive until told otherwise | Resolved 2026-11-28: ₹50 inclusive. PLAN.md 6A.1 and 6A.5 updated |
| 2 | 2026-11-28 | 10_accounts_billing | Razorpay account: sign up, complete KYC, add payout bank account | Needed to charge real money; test mode works without it | Create at razorpay.com with business details; share nothing here, just put keys in `.env` as `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Development uses Razorpay test-mode keys from `.env.example` placeholders | Open |
| 3 | 2026-11-28 | 10_accounts_billing | Google OAuth client ID and secret for sign-in | Google login button | Google Cloud Console → Credentials → OAuth client (Web); put in `.env` as `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Email magic link works without it; Google button hidden when unset | Open |
| 4 | 2026-11-28 | 10_accounts_billing | Email sending for magic links (Resend or similar, free tier) | Login by email link | Create account, put `AUTH_RESEND_KEY` in `.env` | In dev the magic link is printed to the server console | Open |
| 5 | 2026-11-28 | 10_accounts_billing | Public Terms, Privacy and Refund policy pages (text) | Razorpay activation requires them; users need them | Approve the drafts Claude writes in topic 10, or supply your own | Drafts will be written as placeholders marked "DRAFT" | Open |
| 8 | 2026-11-28 | 06_pack_builder | Hosting that allows a 5-minute request (pack builds run inside the API route; Vercel Hobby caps at 60 s, Pro at 300 s; a Node host has no cap) | On-demand pack builds for corridors and small regions | Pick a host before launch; or accept CLI pre-built packs only | Routes declare maxDuration 300; CLI build works without a host | Open |
| 7 | 2026-11-28 | 03_app_scaffold | Try installing the app on a real phone (Android Chrome: menu → Add to Home screen; iPhone Safari: Share → Add to Home Screen) once it is deployed | Only a real device shows the install prompt and splash; headless tests cover manifest, icons and worker | Open the deployed URL on a phone and install; report anything odd | Verified in headless Chromium with Playwright instead | Open |
| 6 | 2026-11-28 | 10_accounts_billing | Postgres database (Neon free tier) | Users and subscriptions need a server database | Create at neon.tech, put connection string in `.env` as `DATABASE_URL` | Local dev uses SQLite via Drizzle so nothing blocks | Open |

## How to resolve an environment variable

Copy `.env.example` to `.env`, fill the value, never commit `.env` (it is in `.gitignore`). For hosted deployments the same keys go into the host's environment settings. Each `.env.example` entry has a one-line comment saying where to get the value.
