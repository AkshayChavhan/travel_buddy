# 04 · Merging, scoring and the template "famous for"

## What is about to happen

`src/server/pipeline/merge.ts` takes the three sources and produces `Place` rows ready for a pack:

```
 OSM elements ─┐
               ├─ matchCandidates ─▶ one candidate per real place
 Wikidata box ─┘       (by Q-id, else by name + ≤400 m; duplicates folded within 300 m)
                              │
                 categoryFor  │  Wikidata classes first, then OSM tags; UNESCO overrides
                 score        │  30 sitelinks + 25 pageviews + 20 heritage + 15 category + 10 article/image
                 templateNarration  "Ancient Buddhist caves in India, a Monument of National Importance."
                              ▼
                 PlaceSchema.parse({ …, en, translations.hi/mr, facts, practical, images, score, sources })
```

## Why

- **Match by id first, name second.** Only a few OSM elements carry a Wikidata id; the rest are joined when a Wikidata item with a compatible name sits within 400 m. `namesMatch` strips type words ("Fort", "Caves", "Mandir", "Leni") before comparing, so OSM's "Lohagad Fort" meets Wikidata's "Lohagad". Different spellings ("Bhaje" vs "Bhaja") do **not** match by name on purpose, because guessing would create false merges; that pair is joined by its Q-id.
- **Wikidata wins on name and coordinates** when matched: its label is the encyclopaedic name and its point is usually the official one. OSM still contributes practical tags (opening hours, fee, website) and the local-script name.
- **Fold duplicates by richness.** Karla Caves appears as two OSM nodes and one Wikidata item; the candidate with the most information (Wikidata sitelinks, then OSM tag count) survives and absorbs the others' links.
- **Scoring follows PLAN 4.3 exactly**, normalised so 40 sitelinks or 100 000 monthly views saturate their term. On the fixture, Karla Caves scores above 60 (announced while driving) and an unlinked viewpoint below 20 (Nearby list only).
- **The template produces real sentences from structure**: Wikipedia's one-line description, inception ("from 1100", "from 100 BCE"), and the heritage label resolved to words. Teaser is the first two sentences of the summary; script the first eight sentences of the article body. Topic 11's LLM polish may replace these, but the pack is already useful without it.
- **Translations are built the same way** from `hi.wikipedia`/`mr.wikipedia` summaries when Wikidata has sitelinks, so Hindi and Marathi narration exist wherever those wikis have an article.

## What I learned

- Tests over the real recorded fixtures caught that "Bhaje Caves" (OSM) and "Bhaja Caves" (Wikidata) are the same place only through the Q-id. A looser name matcher would have been wrong elsewhere; keeping it strict and relying on ids is the safer design.
- `TypeScript` flagged optional arrays on the entity type that the parser always fills; making them required (`string[]`) removed three `possibly undefined` checks and matches reality.
- Place ids: `wd:Q6372431` when Wikidata knows the place, else `osm:node7251607939`. A place that later gains a Wikidata id would change id; packs are rebuilt as a whole, so that is acceptable.
