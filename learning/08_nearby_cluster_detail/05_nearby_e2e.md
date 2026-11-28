# 05 · Proving the tap-to-hear flow end to end

## What is about to happen

`tests/e2e/nearby.spec.ts` drives the whole topic in a real (headless) Chromium on the Pixel 7 profile, against the production build and the recorded Pune–Khandala pack:

1. **With a mocked GPS fix at Karla Caves** (Playwright's `geolocation` and `permissions` options): download the pack from the Popular tab, open Nearby, see "Within 2 km of you" and Karla Caves "right here"; widen to 5 km and see Shirvata Dam; tap the Lakes chip and the dam disappears; search "shiro" and only Shirota Lake remains; press its Play guide and the button turns into Pause; open Karla Caves, see Famous for, Play the story → Pause, the Wikipedia source link and Shirvata Dam under Nearby; Save it; go Back and find the same 5 km list; open Home and find Karla Caves under Saved places.
2. **With location refused** (no permission granted): Nearby explains, offers "Browse a pack instead", and picking the pack anchors the list at Karla Caves.

Same rules as topic 07's offline test: no request mocking (the service worker must stay in play), one worker, the seeded server from `playwright.config.ts`.

Then the docs recheck: `ARCHITECTURE.md` gains the place library, the marks table and the new screens; `PROJECT_FLOW.md` gains the "on foot" runtime path next to the driving one.

## Why

- **The unit tests cover the pieces; this covers the seams**: the location hook feeding `useNearby`, the store surviving Back, the Narrator store flipping buttons, Dexie's live queries updating Home after a toggle on another screen.
- **Mocked GPS is the only honest way** to test Nearby: headless Chromium has no satellite view, and a test that skips location would skip the screen's whole reason to exist.
- **The refused-permission path is tested on purpose.** Most users tap "Don't allow" at least once; the screen must still be useful.

## What I learned

- First run: the row count was 5, not 1. `getByRole("listitem")` also matched the four bottom-tab `<li>`s. Scoping to `getByRole("main")` fixed it, and is the pattern to keep for any list on a tabbed screen.
- Second run: the PWA test from topic 03 failed because "Start guide" was no longer a *link*. The shared Button change from 8.2 (telling Base UI the element is not a native button) made Base UI add `role="button"` to the `<a>`. The e2e suite caught a regression the browser pane did not show. Links styled with `buttonVariants` replaced every `render={<Link />}`, and the Button component went back to its original form.
- Playwright's `permissions: ["geolocation"]` plus `geolocation: {…}` makes `watchPosition` deliver the mocked fix immediately; the refused case needs nothing at all, since headless Chromium denies an un-granted prompt. Both paths run in about ten seconds each.
- Full suite: 8 tests (pwa 4, guide 1, offline 1, nearby 2) in 1.3 minutes against the production build, with 176 unit tests alongside.
