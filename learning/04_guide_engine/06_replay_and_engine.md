# 06 · The engine as a whole, driven by a replayed route

## What is about to happen

The pieces from 4.1 to 4.5 are tied together and proven on a simulated drive:

- `guide-engine.ts` — `GuideEngine.tick(fix, { busy, paused })` runs tracker → mode → search area → place query (throttled to every 2 s or 50 m) → candidate selection → announcer, and returns the estimate, mode, candidates and actions. It takes a `PlaceSource` function so the app can plug in IndexedDB and the tests an array.
- `replay.ts` — `parseGpx` (regex, no DOM), `routeToFixes` (one fix per second along a route at a constant speed, with or without device heading/speed), `stationaryFixes` (sit still for N seconds).
- `tests/fixtures/` — a coarse GPX of the Mumbai–Pune Expressway from Wakad to Bor Ghat and a hand-written pack of 18 real landmarks around Karla, Lonavala and Khandala with approximate coordinates.
- `replay.test.ts` — drives the route at 80 km/h and asserts: Karla Caves announced on the right, Bhaja Caves on the left, Lohagad (5 km from the road) not at all, the chikki shop never, nothing twice, 20 s between utterances, the Lonavala town trio offered as a cluster, and a 30 s stop at Lonavala opening Nearby exactly once with the town's places. A variant runs without a device heading.

```
 GPX route ──routeToFixes──▶ fix, fix, fix … (1 Hz, 80 km/h)
                                   │
                        GuideEngine.tick(fix, status)
                                   │
            ┌──────────────────────┼──────────────────────┐
         tracker                 mode                 announcer
     (estimate, heading)  (stopped/walking/driving)   (speak / cluster / nearby)
                                   │
                        PlaceSource(cells) ← sample pack (tests) / IndexedDB (app)
```

## Why

- **A replay test is the only honest test of a guide.** Unit tests prove each rule; only a whole drive shows whether the rules compose into something a passenger would accept. It runs in under 100 ms, so it is part of `npm test`.
- **Real landmarks with approximate coordinates.** Left and right only mean something against a real road. The fixture is honest about its precision (±200 m) and the assertions only use places well clear of the road's centreline.
- **The engine owns the query throttle**, not the UI: the database is asked every 2 s or 50 m, and in between the previous rows are re-filtered against the fresh position. At 80 km/h that is a query every 50 m, cheap for IndexedDB.
- **Replay helpers live in `src/`**, not `tests/`, because topic 05 will use them for a desktop "demo drive" button.

## What I learned

The replay found three things the unit tests had not:

1. **Groups must never be spoken member by member.** When a far-away cluster was the only thing around, the policy spoke its best member as a single; by the time the group was near, only two were left and the picker never appeared. Now a group is always offered as a cluster; it goes first when close or nearer than the best single, otherwise it waits.
2. **A cluster's members enter the lookahead one at a time**, a few hundred metres apart, so the first was spoken alone before the rest were candidates. Fix: the engine queries and groups within a *halo* 1 km beyond the lookahead, and the announcer only speaks places whose along-road distance is inside the real lookahead (`withinM`). The first attempt at the gate compared the straight-line diagonal of the corridor, which was larger than the halo and gated nothing; the along-road component (`d·cos(rel)`) is the right measure.
3. **The announcer's first tick at time zero was in "stopped" mode** and emitted an empty Nearby action. It now stays silent when there is nothing nearby.

Also: the sample scores for the Lonavala trio first sat below the driving threshold (55), so they were filtered before grouping could happen. Clustering operates on candidates, which is the intended design; the fixture was adjusted, and the lesson is that thresholds and clustering interact. A low-score cluster is simply not announced while driving.

Lohagad Fort is a good example of the corridor rule doing its job: a famous fort, but 5 km from the expressway, so not announced at highway speed. It would appear in walking mode from Malavli or in the Nearby list when stopped there.
