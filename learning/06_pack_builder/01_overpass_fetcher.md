# 01 · OpenStreetMap through the Overpass API

## What is about to happen

The server side begins. `src/server/sources/overpass.ts` asks the Overpass API for everything in a bounding box that could interest a traveller and turns the answer into `RawOsmPlace` records: id, point, English name, other-language names, tags, and the Wikidata/Wikipedia links OSM editors attached.

```
 bbox ──buildOverpassQuery──▶ Overpass QL (13 selectors, unioned, `out center tags`)
      ──fetchOverpass──────▶ POST to overpass-api.de → private.coffee → kumi.systems, backoff 2 s, 4 s, 8 s
      ──parseOverpass──────▶ [{ osmId, lat, lng, name, names, tags, wikidata?, wikipedia?, kind }]
```

A real response for the Lonavala area (bbox 18.60,73.30 → 18.85,73.65) was recorded on 2026-11-28 and trimmed to 18 elements as `tests/fixtures/overpass/lonavala.json`; the parser and the retry logic are tested against it with a fake `fetch`.

## Why

- **Overpass first, because it has the geometry.** OSM knows where the fort's gate is and whether the thing is a node, a way or a relation; `out center` collapses all three to one point so the phone only ever stores a lat/lng.
- **Selectors are a whitelist of tags** (PLAN 1.2): tourism attractions, museums and viewpoints; anything `historic` with a name; caves, waterfalls, peaks; nature reserves and national parks; dams and reservoirs. Places of worship only when linked to Wikidata or Wikipedia, otherwise every roadside shrine would be a candidate.
- **Endpoint rotation and backoff** because public Overpass servers are shared. During the first live query the main server answered 406 (no User-Agent), then 502 "at capacity"; one mirror timed out with 504 and succeeded on the second try. A 400 is treated as our own mistake and not retried.
- **`fetch` and `sleep` are parameters** so tests run instantly and offline.

## What I learned

- The live query returned 57 elements for the Lonavala box. Only 8 carried a `wikidata` tag and 7 a `wikipedia` tag. OSM alone cannot say what a place is famous for; the Wikidata/Wikipedia steps have to find the rest by coordinates, not only by these links.
- Many hits are noise: unnamed viewpoints, "Network Point (Jio)", "Giant Swings" in a theme park. Named-only filtering removes some; the scoring step (6.4) has to handle the rest with sitelink counts and categories.
- The same place appears more than once (Karla Caves as an `archaeological_site` node and a `ruins` node 200 m apart; Lohagad as a node and a relation named in Marathi). De-duplication by Wikidata id and by name-plus-distance is needed before scoring.
- `name:en` is preferred when present and the local-script `name` is kept under `names.local`, so a Marathi-labelled relation like लोहगड still matches "Lohagad".
- A test expectation was typed from memory again ("Varadvinayak Temple"); the fixture says "Varadvinayak Ashtavinayak Temple". Assertions about fixtures must be read from the fixture.
