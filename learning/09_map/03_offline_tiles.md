# 03 · Tiles that come with the pack

## What is about to happen

Until now the map fetched tiles live; from here a pack download also stores the tiles its area needs, so the Map tab works in airplane mode like everything else.

- `lib/map/tile-download.ts` — `downloadPackTiles(db, pack, { signal, onProgress })`: lists the pack's tiles (9.1), skips the ones already stored, fetches the rest six at a time through the TileJSON template, stores each with `putTile`, and writes `tilesTotal` / `tilesDone` / `tilesBytes` on the pack row every few tiles so the progress bar moves. Empty tiles (204 or 404, nothing there) count as done but are not stored; a failed tile is retried once, then skipped, so one bad request never blocks a pack. Abort stops cleanly; running again resumes.
- `lib/map/assets.ts` — `warmMapAssets()`: fetches the style, the sprite sheet and the glyph ranges the labels need (Latin, Latin-1, Devanagari for the three Noto Sans faces) through the page, so the service worker caches them.
- `src/app/sw.ts` — a new cache-first rule, `map-assets`, for `/styles/`, `/sprites/` and `/fonts/` paths on other origins (30 days). Tiles themselves are never cached by the worker: they live in IndexedDB with the pack.
- `lib/download/manager.ts` — after the places (and before the photos): tiles. Pause aborts both; Resume continues both; Delete removes the pack's tiles with the pack.
- `components/download/pack-list.tsx` — a ready pack shows "Map: 412 tiles · 6 MB"; while tiles are still arriving the row shows "Downloading map 40 %" with the bar, and the pack is already usable for the guide.

```
 downloadPack (places) ──▶ status: ready ──▶ downloadPackTiles ──▶ tiles table, tilesDone++ ──▶ warmImages
                                                   │ pause ──▶ abort both
                                                   │ resume ──▶ existing keys skipped
 Map tab ──tb://──▶ tiles table ──hit──▶ offline map
```

## Why

- **Places first, tiles second.** A traveller who stops the download early still has what the voice guide needs; the map degrades to blank tiles, not the other way round.
- **Six at a time.** Tile servers are built for bursts of a dozen requests per map view; six keeps a 268-tile corridor under a minute without hammering a public service.
- **Not storing empty tiles** keeps the table small (ocean and empty countryside are common at z13–14) and costs nothing offline: a missing key yields the same empty tile.
- **Assets in the worker, tiles in the database.** Fonts and sprites are shared by every pack and change rarely: Cache Storage is right for them. Tiles belong to packs, are counted in the storage meter and deleted with the pack: IndexedDB is right for them.

## What I learned

- The real Pune–Khandala pack stores 967 tiles, 23 MB, in about 35 seconds on a laptop connection, with the row reading "Downloading map… 35 %" on the way and "map 967 tiles, 23 MB" after. Its bbox is wider than the demo corridor's, so it has more tiles than the 268 in the unit test; both are computed by the same maths and neither is typed by hand any more.
- Opening the Map tab afterwards made exactly one network tile request (a z3 tile outside the pack's area); every other tile came from IndexedDB through the protocol. That is the offline behaviour, observed online.
- The storage meter only refreshed when a pack appeared or disappeared; tiles landing after the places did not move it. Its refresh key now includes each pack's chunk and tile counters.
- `npx serwist build` on its own produces a worker whose precache list names the production chunks; against the dev server those 404, the new worker fails to install and the browser keeps the old one ("Registered service worker now redundant!" in the console). Worker rules are therefore only testable on `npm run build && npm run start`, which is what the e2e suite does.
- The in-page map stalled once after a Fast Refresh with the module-level style promise and protocol flag; a clean load was ready in two seconds. Noted, not chased: the e2e test in 9.6 is the arbiter.
