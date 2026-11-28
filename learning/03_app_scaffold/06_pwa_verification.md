# 06 · Verifying the PWA for real

## What is about to happen

Sub-task 3.3 built the service worker; this sub-task proves it works in a real browser rather than trusting the build output. Playwright (planned for topic 12 anyway) is installed now with headless Chromium, and four end-to-end tests run against the production server:

1. The manifest is linked, named, `standalone`, and has 192/512 px icons plus a maskable one.
2. The service worker registers, activates, and has precached more than 20 shell files.
3. With the network switched off, reloading `/` still shows the Home screen, and a never-visited page shows the offline fallback.
4. Every bottom tab is reachable and at least 64 px tall.

```
 npm run build            → .next/ + public/sw.js
 npm run test:e2e         → Playwright starts `next start` on :3000 (or reuses it)
                            Pixel 7 emulation, headless Chromium
```

## Why

- **The build said "precache 34 URLs" and was wrong twice.** Only a browser can tell whether a service worker actually installs. A green build is not a green PWA.
- **Playwright over Lighthouse.** Lighthouse's headless Chrome hung for five minutes on this machine and was killed. Lighthouse also dropped its PWA category in version 12, so it would not have answered the installability question anyway. Playwright gives assertions the project keeps.
- **The in-app browser pane could not be used** for the service worker check: it fetched `/sw.js` fine but refused to register any worker ("An unknown error occurred when fetching the script") for both module and classic types. That is the pane's sandbox, not the app, and it was confirmed because real Chromium gave a different, specific error.

## What I learned

Two real bugs, both invisible in the build log, found by reading the worker's own error through the Chrome DevTools Protocol (`ServiceWorker.enable` + `workerErrorReported`):

1. **`add-to-cache-list-conflicting-entries`.** `/~offline` was listed twice: automatically as a prerendered route (content-hash revision) and again in `additionalPrecacheEntries` (git-commit revision). Two revisions for one URL make the precache list invalid and the worker throws during evaluation. Fix: drop the manual entry; `precachePrerendered` already covers it.
2. **`bad-precaching-response` 404.** Next 16 writes `_buildManifest.js`, `_ssgManifest.js` and `_clientMiddlewareManifest.js` into `.next/static/<buildId>/` but does not serve them. Serwist's default glob picked them up, the install fetched them, got 404, and the whole install was rejected. Fix: `globIgnores` for those three files. The precache list went from 34 to 30 entries.

Other notes:

- A quick way to find a service worker's top-level error without DevTools: run the same script in a plain `new Worker("/sw.js")` and read `onerror`. It stops at the first service-worker-only API (`self.skipWaiting`), which at least proves everything before that line is fine.
- Playwright's `getByRole("link", { name: "Download" })` matched both the tab and the "Go to Download" button; scoping to the `navigation` landmark and `exact: true` fixed it. Accessible names are part of the UI contract now.
- Real-device installation (Android Chrome "Add to Home screen", iOS Safari "Add to Home Screen") could not be exercised from this machine. The manifest, icons and worker are the inputs those flows need and all are verified; the first run on a phone is noted in `docs/PENDING.md` as something for the owner to try.
