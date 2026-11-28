# 05 · The demo drive and the guide's end-to-end test

## What is about to happen

A **Try a demo drive** button on the idle guide screen loads the hand-written sample pack into IndexedDB and replays a 15 km stretch of the Mumbai–Pune Expressway (Kamshet → Karla → Lonavala → Khandala) at 10× speed through the real session: engine, store, screen and voice. Anyone can see and hear the guide at a desk, and a Playwright test can assert on it.

- `src/lib/demo/sample-pack.ts` — the 18-landmark pack, moved here from the test fixtures because the app now uses it too.
- `src/lib/demo/demo-route.ts`, `demo-drive.ts` — the route, `loadDemoPack()`, `demoGeoSource()`.
- `tests/e2e/guide.spec.ts` — clicks the demo, waits for the Driving badge and 80 km/h, waits for the card to show **Karla Caves** "on your right", checks the four big controls are at least 56 px, pauses and resumes, presses Faster and sees 1.1×, stops and lands back on the idle screen.

```
 click "Try a demo drive"
   └─ loadDemoPack() → packs + places in IndexedDB
   └─ start(demoGeoSource())  →  replayGeoSource(routeToFixes(route, 80 km/h), speedup 10)
         fixes keep route time; emitted 10× faster
   screen: Driving · 80 km/h → "Next up: Bhaja Caves" → "Now: Bhaja Caves" → "Now: Karla Caves" …
```

## Why

- **A demo is also the honest way to test the screen.** Headless Chromium has no GPS; the replay source is a first-class `GeoSource`, so the test exercises exactly the production path except for where fixes come from.
- **Start the demo where the action is.** The first cut started at Talegaon and idled for a minute before the first landmark. Nobody trying the app would wait that long; the route now starts at Kamshet and Bhaja Caves is announced within about ten seconds.
- **Keep it in the product**, not behind a developer flag. A traveller with no pack downloaded yet can still experience the guide before committing to a download or a subscription.

## What I learned

Three bugs, each only visible when the whole thing ran in a real browser:

1. **Speech engines do not always fire `end`.** In headless Chromium the first utterance never ended, so the session stayed "busy" forever and nothing after Bhaja Caves was announced. The `Speaker` now has an end watchdog: an utterance is considered finished after `90 ms × characters ÷ rate + 4 s` if the engine has not said so, paused time excluded. This matters on real phones too; some Android voices drop the event after a pause.
2. **Replaying time must keep route time.** The replay source re-stamped fixes to wall-clock time so the engine "saw" a drive 10× faster. A 20 s cooldown then covered 4 km of road and Karla Caves was passed before its turn. Fixes now keep their own timestamps; only the emission is sped up. Cooldowns and hold times mean seconds of driving, as designed.
3. **A stale server.** After rebuilding, the end-to-end test kept failing on the old button label because an earlier `next start` was still listening on port 3000 and Playwright reused it (`reuseExistingServer: true`). Killing by port (`lsof -ti:3000`) is the reliable way; `pkill -f "next start"` does not match the `next-server` process name.

Also: Playwright's default 60 s test timeout is too short for a 15 km drive at 10×, so this spec sets 150 s. The polling debug script that found bug 1 (print the card heading and `speechSynthesis.speaking` every five seconds) was more useful than any assertion; it is described here rather than kept, since it was throwaway.
