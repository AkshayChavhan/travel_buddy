# 01 · Wikipedia, twenty titles at a time

## What is about to happen

Topic 06 fetched three things per place from Wikipedia, one request each: the REST summary, the pageviews, and the long extract. Two hundred-odd requests, throttled by Wikimedia's anonymous rate limit, made the Pune–Khandala build take 26 minutes, far over the 300-second ceiling an API route gets. The task board carried the fix forward to here.

- `fetchPages(lang, titles)` in `src/server/sources/wikipedia.ts` asks the **MediaWiki Action API** for up to 20 titles in one request: `prop=extracts|description|pageprops|pageimages|coordinates|pageviews` with `exintro` (the lead paragraph, the same text the REST summary gives), `ppprop=wikibase_item|disambiguation`, a 320 px thumbnail and the original image, coordinates, and the last 60 days of views. It follows `continue` when the server pages its answer, maps `normalized` and `redirects` entries back to the titles we asked for, and skips missing and disambiguation pages. Views become a monthly figure (daily average × 30) so the scoring from topic 06 is unchanged.
- The builder groups titles by language, calls `fetchPages` in chunks of 20, and keeps the per-title long extract only for places with enough sitelinks to be announced, as before. One recorded answer for six titles (one of them deliberately missing) is the fixture.

```
 before: per place   GET /page/summary/T   GET /pageviews/.../T   GET api.php?prop=extracts&titles=T     (~3 × 70 requests)
 after:  per 20      GET api.php?prop=extracts|description|pageprops|pageimages|coordinates|pageviews&titles=T1|…|T20   (~4 requests)
         per top place                                            GET api.php?prop=extracts&titles=T  (long text, as before)
```

## Why

- **The limit is requests, not bytes.** Wikimedia throttles anonymous clients by request rate; a 20-title answer is 15 KB and costs one request. The same information in one twentieth of the calls is the whole fix.
- **Pageviews from the Action API** (`prop=pageviews`) replace the REST per-article endpoint, which has no batch form at all; that endpoint was a third of the requests.
- **Long extracts stay per title** because TextExtracts returns full text for one page per request; intros for many. They are only fetched for places that can be announced, which is what the long text is for.
- **A recorded fixture, with a missing title in it**, so the test proves the mapping from asked-for titles to answered pages (normalisation, redirects, missing) without the network.

## What I learned

- The recorded fixture (six titles, one invented) shows the Action API answering everything in one 15 KB response: intro, description, Wikidata id, thumbnail, coordinates and 60 days of views per page, with the missing title flagged. Three new tests cover the title mapping (normalisation, redirects, `continue`), chunking by 20 and the disambiguation filter; 53 server tests pass.
- Dependencies had vanished with an environment reset; the first "clean" typecheck and test runs had run nothing. `npm ci` from the lockfile restored them. Lesson for the log: a check that prints nothing is not a check that passed.
- The live corridor rebuild was started to measure against topic 06's 26 minutes and was still fetching the 95 long extracts when the user asked to pause; the Wikipedia summary stage, which used to be most of the time, took 111 seconds for 7 requests. The final number goes into 06_recheck.
