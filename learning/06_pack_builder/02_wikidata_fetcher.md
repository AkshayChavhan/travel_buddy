# 02 · Wikidata: finding places by coordinates and reading their facts

## What is about to happen

`src/server/sources/wikidata.ts` does two jobs:

1. **Find notable places in a box, by class.** A SPARQL query with `wikibase:box` returns every item with coordinates inside the bbox whose type (`P31`, followed through `P279*` subclass chains) is in a whitelist of 33 classes: forts, caves, archaeological sites, temples, mosques, churches, museums, waterfalls, lakes, dams, mountain passes, hill stations, national parks, monuments, World Heritage Sites, and so on. Each class carries the app category it maps to.
2. **Read entities.** `wbgetentities` in batches of 50 gives labels in English, Hindi and Marathi, the description, and claims: instance of, inception (formatted by precision: year, decade, century), heritage designation, image, style, religion, architect, named after, elevation, area, coordinates, and the sitelinks with their titles, which is how the Wikipedia step knows the Hindi and Marathi article names.

`fetchLabels` resolves referenced Q-ids (for example `Q17047513` → "Monument of National Importance") so templates can say words rather than ids.

```
 bbox ──buildBoxQuery──▶ SPARQL (VALUES ?class {…}; wikibase:box; P31/P279*) ──▶ 273 rows → 30 items (Lonavala box)
 qids ──fetchEntities──▶ wbgetentities ×⌈n/50⌉ ──▶ WdEntity { labels, instanceOf, heritage, inception, image, sitelinks… }
 ids  ──fetchLabels────▶ { Q17047513: { en: "Monument of National Importance", hi: "राष्ट्रीय महत्व का स्मारक" } }
```

## Why

- **Coordinates, not OSM links, are the bridge.** Of 57 OSM elements around Lonavala only 8 carried a Wikidata id; Wikidata itself knows 30 relevant places with coordinates there, including Lohagad and Bedse Caves which OSM had not linked. Matching the two by distance happens in 6.4.
- **A class whitelist with subclass chains.** Without a class filter the box query returned 272 items: villages, railway stations, a Lok Sabha constituency, a reality-TV series filmed in Lonavala. With the whitelist it returned 30, all places a traveller might stop for. "Hill fort" is not listed but matches through `P279*` to "fort".
- **Categories decided here, by whitelist order.** The first matching class wins, so a fort that is also an archaeological site is a fort.
- **Hindi and Marathi labels and sitelinks** are fetched now because the narration languages need them later, and one request is cheaper than three.

## What I learned

- A first version of the whitelist included `Q3914` by mistake, which is "school": two schools showed up in the Lonavala results. Every class id in the list is now paired with its label in the source so a wrong id is visible in review.
- Bedse Caves is typed `Q88778578` ("artificial cave"), which is not a subclass of "cave"; it had to be added explicitly. Wikidata's hierarchy has such gaps, so the list will grow as packs are built.
- Items with no English label come back labelled with their own Q-id. They are dropped: a guide cannot announce "Q19805931".
- The class-filtered query took about 15 s for this small box. Large regions will need tiling into smaller boxes and a cache, which 6.5 provides.
- `wbgetentities` returns one row per class match in SPARQL results; folding rows into items is the parser's first job, and the recorded fixture keeps 87 rows for 12 items to make sure of it.
