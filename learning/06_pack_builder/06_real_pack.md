# 06 · Building a real pack: Pune to Khandala

## What is about to happen

The pipeline runs for real: `npm run pack:build -- corridor 73.8567 18.5204 73.385 18.755 10 en,hi --force`, the Mumbai–Pune Expressway corridor from Pune to Khandala with a 10 km buffer, English and Hindi. The result is kept as `tests/fixtures/packs/pune-khandala.json` (288 kB) for topic 07's download tests and for anyone who wants to see what a pack looks like.

## What came out

| | First run | After fixes |
|---|---|---|
| Places | 285 | 284 |
| With Wikipedia text | 9 | 66 |
| With Hindi narration | 0 | 16 |
| With an image | 172 | 175 |
| Score ≥ 55 (announced while driving) | 1 (Karla, 56) | 15 (Karla 73, Aga Khan Palace 70, Shaniwar Wada 70, Bhaja 66, Lohagad 65 …) |
| Build time | 127 s | 1 672 s |

Categories: 131 temples, 24 museums, 22 viewpoints, 19 monuments, 17 memorials, 13 lakes, 11 forts, 7 caves, 6 waterfalls.

## What the real build exposed (and what changed)

1. **Wikidata's box query timed out.** `?item wdt:P31/wdt:P279* ?class` inside a `wikibase:box` over a 0.5° tile returned 504. Now the box query asks only for direct classes (`P31`), fast, and a second small query resolves the distinct class ids against the whitelist through `P279*`, cached across tiles. SPARQL calls retry with backoff.
2. **Three wrong class ids.** A jail scored 41 in category "science". Checking every whitelist id's label on Wikidata showed `Q40357` is "prison" (I had written "planetarium"), `Q1200957` is "tourist destination" (not "science museum") and `Q1414991` is a bare "area". The list now carries verified labels and a comment saying so.
3. **Wikipedia rate limits.** 105 places had articles but only 9 got text: anonymous bursts from four workers drew HTTP 429, and the pipeline swallowed the errors by design. Every Wikimedia call now goes through one helper that honours `Retry-After` or backs off 2 s, 4 s, 8 s; the pipeline runs two workers. Coverage went to 66 of 66 articles, but the Wikipedia phase took 26 minutes.
4. **Template oddities.** "Village in Maharashtra, a Monument of National Importance" (the article "Rajmachi" is about the village); "built 1892, from 1892"; Hindi lines with an English "a" in the middle. Settlement descriptions now yield to the class label, a year already in the description is not repeated, and non-English narration is a plain comma list ending in "।".

## What I learned

- **Verify ids, never recall them.** Every mistaken Q-id looked plausible in code review; only a label lookup revealed them. The same lesson as the test fixtures in earlier topics, one layer up.
- **Public APIs fail in different ways and each needs its own handling**: Overpass is "at capacity" (rotate mirrors), Wikidata SPARQL times out (make the query cheaper), Wikimedia throttles bursts (slow down and retry). A pipeline that treats them all as "retry later" would have hidden the second problem.
- **26 minutes is too slow for on-demand builds** inside a 300 s API route. The right fix is fewer requests, not faster ones: the MediaWiki Action API returns descriptions, intro extracts and page images for 20 titles per call. That is logged as a follow-up (topic 11, before LLM polish, since that step wants the same text); for now packs are pre-built with the CLI.
- Scores spread as intended once pageviews arrived: 15 of 284 places clear the driving threshold, 141 sit in the 30s (walking-mode material), 102 below 20 (Nearby list only). The number of temples (131) says the OSM/Wikidata filter is generous in towns; the threshold keeps the voice quiet about them on the highway.
