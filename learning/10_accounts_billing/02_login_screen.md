# 02 · The login screen

## What is about to happen

`/login` stops being a placeholder. It is a fullscreen page (outside the tab bar, like the guide) with one job: get a name on the phone in as few taps as possible.

- **"Try free for 10 days"** at the top, the price under it in plain words, so nobody signs up without knowing what happens on day eleven.
- **Continue with Google**, only rendered when the server has the Google keys (PENDING row 3). The page is a server component, so it can read the environment and pass a boolean down; the client never learns the keys.
- **Email**: one field, one button. Submitting calls Auth.js's `signIn("email", { redirect: false })` and the page flips to "Check your email", with the address shown and a "Use another address" link. When the server runs with `AUTH_DEV_LINKS=1`, an extra **Open the link here** button fetches the link from the dev endpoint and follows it, which is how the e2e test and a developer without a mailbox sign in.
- **Already signed in** → straight back to where you were. `?next=/download` is carried through both providers as `redirectTo`, so "sign in to download" lands on Download.
- **Try the demo without an account** → `/guide`, because PLAN 6A.1 says the demo needs no account.
- Errors from Auth.js (`?error=…`) show as one friendly sentence; the raw code is kept in a `title` for debugging.

```
 /login?next=/download ──▶ (server) auth()? ──yes──▶ redirect(next)
                              │ no
                              ▼
                         <LoginForm google={bool} devLinks={bool} next>
                              ├─ Google ──▶ signIn("google", { redirectTo: next })
                              └─ Email ──▶ signIn("email", { redirect: false, redirectTo: next }) ──▶ "Check your email"
                                                               └─ dev: GET /api/dev/magic-link → location = link
```

## Why

- **Server component decides what to render**, client component handles taps. Reading `process.env` on the client is impossible anyway, and the split keeps every secret-adjacent decision on the server.
- **`redirect: false` for email.** The default would navigate to Auth.js's own "check your email" page, which is unstyled and off-brand; staying on our page with a state change is friendlier and lets the dev shortcut live next to the message.
- **No password field, ever.** Nothing to forget, nothing to leak, nothing to reset. The plan's two methods are exactly the two that need no secret from the user.
- **The demo stays open.** A traveller evaluating the app at a desk should hear the guide before giving an email address.

## What I learned

- The first render of `/login` failed on the server with "Failed query: CREATE SCHEMA … Received an instance of URL". PGlite builds the paths to its WebAssembly and data files from `import.meta.url`; bundled into a page's server code those become URL objects that Node's `fs` rejects. API routes had been fine by luck of bundling. `serverExternalPackages: ["@electric-sql/pglite"]` in `next.config.ts` loads it as a plain Node package everywhere, which is also what PGlite's own docs recommend for Next.
- Checked at phone width in the browser pane: the Google button is absent (no keys), the email form sends, the page flips to "Check your email", the dev button follows the recorded link, the browser lands on `/download` (the `next` parameter) with `/api/auth/session` returning the new user, and a later visit to `/login` while signed in goes straight to Home.
- The unstyled first screenshot was the stale production worker in the dev tab failing the CSS request; unregistering it fixed the styling. Same dev-only artefact as in topic 09, not an app bug.
- `signIn(provider, { redirect: false })` from `next-auth/react` needs no `SessionProvider`; the screens that later need to know who is signed in will read the entitlement token from IndexedDB instead, which works offline.
