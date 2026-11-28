# 03 · Candidate lookup and phrasing

## What is about to happen

Two modules that sit between the database and the voice:

- `candidates.ts` — given the traveller's position, heading and mode, decide **which geohash cells to query** and then **which of the returned places count**: within range, not behind, inside the driving corridor, important enough. Each survivor becomes a `Candidate` carrying its distance, bearing and signed relative angle.
- `phrase.ts` — turn a candidate into **words**: "On your left, 5 kilometres: Bhimbetka. Rock paintings 30,000 years old." plus the cluster sentence "Several places coming up ahead on your left: a fort, two temples and a museum. Tap to choose."

```
 mode + speed ──▶ searchAreaFor ──▶ { aheadM, halfWidthM, maxRelDeg, minScore }
                                          │
 pos + heading ──▶ cellsToQuery ──▶ ["te7u8", …] ──▶ IndexedDB (topic 05 wires this)
                                          │
 rows ──▶ selectCandidates ──▶ [ {place, distanceM, bearingDeg, relDeg} … ] sorted by score, then distance
                                          │
                               announcementText / clusterText ──▶ speech
```

## Why

- **Lookahead scales with speed** (`speed × 120 s`, clamped to 3..10 km, capped by the user's setting). The goal is that an announcement lands about two minutes before the place, whatever the speed, so there is time to decide to turn off.
- **A corridor, not a circle, while driving.** A bbox and a distance check would still keep a temple 4 km to the side and 1 km ahead. The side/ahead decomposition (`d·sin(rel)`, `d·cos(rel)`) keeps only what is within `halfWidthM` of the road and not more than 500 m behind.
- **Importance thresholds per mode** (55 driving, 30 walking, 0 stopped) come straight from PLAN 4.3. At highway speed only places worth a detour are spoken.
- **Phrasing is a separate module** so it can be translated and tuned without touching selection logic. Distances are rounded the way people say them: under 300 m "right here", under 2 km to the nearest 100 m, above that to the nearest half kilometre.
- **Language fallback is in one place** (`narrationFor`): the pack's text in the chosen language, else English.

## What I learned

- The relative angle sign convention decided in 4.1 (negative = left) pays off here: `directionPhrase` is a plain ladder of ranges with no further geometry.
- Writing the expected sentences in tests first ("On your left, 5 kilometres: …") exposed small decisions early: capitalising the first word, "1 mile" versus "2 miles", "1000 metres" rather than "1 kilometre" at exactly 1 km. Each one is now a test, so later tweaks are deliberate.
- Clustering text averages the relative angles of the group. For a group that straddles the road (some left, some right) that averages to "straight ahead", which is acceptable; a smarter split can come later if real drives show it mattering.
