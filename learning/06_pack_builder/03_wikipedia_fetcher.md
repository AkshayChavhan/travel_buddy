# 03 · Wikipedia: the words

## What is about to happen

`src/server/sources/wikipedia.ts` fetches three things per place:

| Function | Endpoint | Gives |
|----------|----------|-------|
| `fetchSummary(lang, title)` | REST `page/summary` | first paragraph, one-line description, thumbnail (~320 px) and original image URLs, coordinates, page id, Wikidata id |
| `fetchMonthlyViews(lang, title)` | Wikimedia pageviews API | average views per complete month over the last three months, a popularity signal for scoring |
| `fetchExtract(lang, title, maxChars)` | `action=query&prop=extracts&explaintext` | plain-text article body cut at a sentence boundary, raw material for the long narration |

All three take `lang`, so the same code reads `hi.wikipedia.org` and `mr.wikipedia.org` using the titles from Wikidata sitelinks. Recorded responses for Karla Caves are the fixtures.

## Why

- **Summary for everything, extract only where needed.** The summary is one small request and already contains the first paragraph, which is often enough for a "famous for" line. The 14 KB extract is fetched only for places that will get a long script (high score), to keep pack builds fast and polite to Wikimedia.
- **Complete months only for pageviews.** The current month is partial (89 views on the 28th versus 3 400 the month before); averaging it in would halve a place's popularity depending on the day the pack is built.
- **Image URLs are stripped of tracking parameters** (`?utm_source=…`) so the phone caches one stable URL per image and the service worker's cache key does not change between builds.
- **Cut at sentences.** A narration that stops mid-word sounds broken; the cutter looks back for ". " or the Devanagari full stop "।" and trims there if that keeps at least half the budget.

## What I learned

- Hindi article titles cannot be guessed from English ones: "Karla Caves" is "कार्ले की गुफाएँ" on hiwiki and "कार्ले लेणी" on mrwiki. The only reliable source is the Wikidata sitelinks fetched in 6.2.
- Disambiguation pages come back as summaries with `type: "disambiguation"`; they are treated as "no article", otherwise a place could be described by a list of unrelated meanings.
- The sentence cutter had an off-by-one: the Devanagari test string's full stop sat exactly at half the budget and the check used `>` instead of `>=`. Small, but it is exactly the kind of thing a test with a non-Latin string catches.
