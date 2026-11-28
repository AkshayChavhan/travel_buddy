# 01 · Geo math

## What is about to happen

The first piece of the guide engine: `src/lib/engine/geo.ts`, a handful of pure functions over latitude and longitude, with tests against known distances.

| Function | Answers |
|----------|---------|
| `distanceM(a, b)` | How far is the place? (haversine, metres) |
| `bearingDeg(a, b)` | In which compass direction is it? |
| `relativeAngleDeg(heading, bearing)` | Is it left (negative) or right (positive) of where I am going? |
| `destination(from, bearing, m)` | Where do I end up after m metres that way? (used to build the lookahead box) |
| `lookaheadBbox(pos, heading, ahead, halfWidth)` | Which rectangle of the map should I search? |
| `coverCells(bbox, maxCells)` | Which geohash prefixes cover that rectangle, using at most N of them? |

```
            ahead (5 km when driving)
   ┌──────────────────────────────────────┐  ← lookaheadBbox: rotated rectangle,
   │                  ▲ heading           │    then its axis-aligned bounding box
   │     halfWidth ◀──●──▶ halfWidth      │
   └──────────────────────────────────────┘
   ↑ 500 m behind, so a place just passed is still announced once

   coverCells → ["te7ub", "te7uc", "te7uf", ...]   → one IndexedDB prefix query
```

## Why

- **Hand-written haversine instead of Turf.js on the phone.** Six functions, forty lines, no dependency in the client bundle. Turf stays in the plan for the server, where corridor buffering of a whole route needs real polygon work.
- **Relative angle is signed.** The phrasing module only needs the sign and magnitude: −20..20 is "straight ahead", −70..−20 "ahead on your left", and so on (PLAN 5.3).
- **Lookahead as a bbox, not a polygon.** IndexedDB can only do prefix queries, so the search area must be expressible as geohash prefixes. An axis-aligned box over-fetches at the corners; the candidates step (4.3) filters by exact distance and angle, which is cheap for a few dozen rows.
- **Adaptive geohash precision.** A 10 km driving box at precision 6 would need hundreds of cells; at precision 5 (about 5 km cells) it needs 4 to 9. `coverCells` starts fine and coarsens until the count fits, so the query stays one round trip whatever the speed.

## What I learned

- A test fixture from memory was wrong again: "Pune to Mumbai is 119 km" was an estimate; the great-circle distance between those two city-centre coordinates is 120.2 km. The haversine was right, the expectation was not. Reference numbers in tests must come from a calculation or a cited source, never from recall. The Bhopal–Sanchi value was checked the same way.
- `ngeohash.bboxes` takes `(minLat, minLon, maxLat, maxLon, precision)`, latitude first, which is the opposite of GeoJSON's `[lng, lat]` order. Every geo library picks one; this project writes `{ lat, lng }` objects everywhere so the order can never be confused.
- Mean Earth radius 6 371 008.8 m (IUGG) rather than the rounder 6 371 000: it does not matter at 5 km, but it costs nothing to use the standard constant.
