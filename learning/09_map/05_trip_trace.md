# 05 · The trip trace

## What is about to happen

Every guide session already records a trip (topic 05): start and end time, distance, how many places were announced, and a thinned path (one point per ~100 m). Nothing showed it yet. Now:

- `lib/trips/trips.ts` — `lastTrip(db)` returns the most recent trip with the places it announced (joined from `announcedLog` and `places`, in the order they were heard), plus `pathBbox(path)` for framing.
- `components/trips/last-trip-card.tsx` — Home's **Last trip** card: date, duration, distance, places heard, and a still map with the route drawn and the announced places pinned. Tapping opens the Map tab on the whole trip.
- The Map tab learns a third kind of focus: `tripId`. It loads that trip, draws the path, frames it, and shows the announced places as pins (the other places stay as clusters).

```
 trips (path, times, counts) ──┐
 announcedLog (tripId, placeId) ├──▶ lastTrip ──▶ card: 12 Dec · 48 min · 67 km · 9 places heard · mini map
 places ───────────────────────┘                  └── tap ──▶ setFocus({ tripId }) ──▶ /map: path + pins, fitted
```

## Why

- **The data was already there.** Topic 05 wrote trips and the announced log for exactly this; the card is the first reader. If the join had needed new fields the schema would have changed, but it did not.
- **Still map on Home, full map on tap.** Same split as the place detail: Home stays light and glanceable; the Map tab is where you pan.
- **Only the last trip.** PLAN puts the full trips history in topic 12; one card that proves the trace works is enough here and gives topic 12 the query and the map behaviour to build on.

## What I learned

- Home now reads "28 Nov · 2 min · 70.1 km · 12 places heard" for the last demo drive, with the expressway route drawn in amber on the still map and the heard places clustered along it; tapping opens the Map tab framed on the route. The duration is wall-clock time, which is why a 10× demo shows 2 minutes for 70 km; real drives will read right.
- "Bhaja Caves, Bhaja Caves" in the heard list is the demo pack and the real pack both announcing their own copy of the same cave (different ids). Same cross-pack duplicate as in 8.4, same note for topic 12.
- Dexie's `orderBy("startedAt").last()` gives the newest trip in one indexed read; the join to places is `bulkGet` on the distinct announced ids, so the card costs two queries however long the log is.
- The Map tab treats a trip focus differently from a place focus: it frames the path's bbox (through the one-time `fit`) rather than jumping to a point, so the camera code did not need a third mode, only a different `fit`.
