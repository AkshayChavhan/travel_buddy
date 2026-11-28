# 03 · The Nearby screen

## What is about to happen

The Nearby tab becomes the "I have stopped, what is here?" screen from PLAN 5.4 and screen 4:

- `lib/place/use-location.ts` — a hook around `watchPosition` with explicit states: *locating*, *ready* (position, accuracy), *denied* (the user refused), *unavailable* (no GPS at all), plus a **manual** position for browsing. The position only changes when the phone has moved more than 25 m, so the list does not flicker with GPS noise.
- `app/(tabs)/nearby/page.tsx` — the screen:
  - a radius picker (1, 2, 5, 10 km),
  - a name search box,
  - category chips built from what is actually in range (a chip for "Forts (3)" appears only when forts are in range),
  - the list, grouped by category in the fixed order, each row with distance and compass direction ("1.5 kilometres north-east", or "right here"), a Play guide button driven by the shared Narrator, and a tap-through to the detail page from 8.2.
- Honest empty states: no pack downloaded → go to Download; nothing in range → widen the radius; location denied or unavailable → **Browse a pack** instead, which anchors the list at the pack's most important place ("Browsing from Karla Caves").

```
 watchPosition ──▶ useLocation { status, pos, accuracyM }
                          │ (or manual: top place of a pack)
                          ▼
 useNearby(pos, radius) ──▶ placesAround ──▶ filter: category chips, search ──▶ groupByCategory ──▶ rows
                                                                                     │
                                                                  PlayButton (short) ┘ ──▶ Narrator
```

## Why

- **The engine is not involved.** The guide's Nearby sheet (topic 05) is for the moment you stop during a drive. This tab is for whenever you open the app on foot, with no session running; it only needs a position and the place library from 8.1.
- **Compass points instead of left/right.** A stationary phone has no GPS heading, and the device compass is a later topic. "North-east" is always true; "on your left" would be a guess.
- **Chips come from the results**, not from the full category list: 22 chips where 19 are empty would be noise on a phone screen.
- **A manual anchor keeps the screen useful on a laptop and in tests** that cannot grant location, and for a traveller planning from a hotel room who wants to see what is around tomorrow's stop.
- **25 m hysteresis on the position** matters because `useLiveQuery` re-runs on every dependency change; a raw GPS feed updates about once a second even when you stand still.

## What I learned

- **Back must land on the same list.** The first version kept radius, chip, search and the manual anchor in page state; tapping a place and pressing Back remounted the page, lost all four and prompted for location again. They now live in a tiny Zustand store (`nearby-store.ts`) that survives navigation, and `useLocation` takes the anchor as an argument instead of owning it. Verified in the browser pane: pick the pack, widen to 5 km, open Shirvata Dam, Back → the same 5 km list "within 5 km of Karla Caves".
- The browser pane refuses location, which made the denied state the first thing tested rather than the last. Browsing from a pack anchors at Karla Caves (score 73, the pack's top place); 2 km shows only Karla itself, 5 km adds three lakes and two dams, matching the unit test from 8.1.
- React's `react-hooks/set-state-in-effect` rule rejects a synchronous `setState` inside an effect. The "no geolocation API" branch now defers its state update by a tick, like the browser's own callbacks.
- Chips were first listed in the order places were found (nearest first), so "Dams" came before "Lakes" while the sections below used the fixed category order; the chips now use the same order.
- 64 of the 69 `practical.website` values in the real pack are the Wikipedia article URL, because the builder (topic 06) falls back to it. The detail page hides a website row that duplicates the Wikipedia source; the builder fix is noted for topic 11.
