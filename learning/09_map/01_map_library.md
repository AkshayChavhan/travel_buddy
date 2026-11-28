# 01 · The map library: tiles that live on the phone

## What is about to happen

Topic 09 adds a map. The plan said "MapLibre + PMTiles per pack"; the first design decision changes the second half:

- **Protomaps' daily planet builds** are the PMTiles source the plan had in mind. Their download page says hotlinking is discouraged and URLs may change, and the hosted API needs a key. So a production deployment must copy a build (or a regional extract) to its own storage. That is a user-side task, logged in `docs/PENDING.md`.
- **OpenFreeMap** serves OpenMapTiles-schema vector tiles with no key, open CORS and a published TileJSON (`https://tiles.openfreemap.org/planet`), plus a complete MapLibre style (`/styles/liberty`), fonts and sprites. It is the default while nothing is self-hosted, configurable through two `NEXT_PUBLIC_*` variables.

Whatever the source, the phone never talks to it directly from the map. A custom MapLibre protocol, `tb://tiles/{z}/{x}/{y}`, answers every tile request: **IndexedDB first** (tiles saved with a pack), **network second** (the XYZ template from the TileJSON), **an empty tile last** (offline and not saved, so the map stays blank there instead of erroring).

Pieces in `src/lib/map/`:

- `config.ts` — the TileJSON and style URLs (env with defaults) and the attribution string the licences require.
- `tiles.ts` — tile maths: lng/lat → tile x/y at a zoom (Web Mercator), the tiles covering a bbox per zoom, the zoom cap for a pack (small corridor → z14, big region → z11) with a budget of 2 500 tiles so a region pack does not become 200 MB.
- `tile-store.ts` — database **version 3** adds `tiles` (`key, *packIds`): one row per tile, shared between packs the same way places are, deleted only when no pack needs it.
- `protocol.ts` — the `tb://` handler described above and the cached tile URL template.
- `style.ts` — fetches the hosted style and rewrites it: the `openmaptiles` source now points at `tb://`, raster hillshade sources are dropped (online-only), attribution is set.

```
 MapLibre ──tb://tiles/14/5804/3723──▶ protocol ──▶ tiles table (IndexedDB) ──hit──▶ bytes
                                                 └──miss──▶ fetch template{z}/{x}/{y} ──▶ bytes (and no store: downloads do that)
                                                 └──offline──▶ empty tile
```

## Why

- **Store first, not cache first.** The browser's HTTP cache and the service worker both evict under pressure. A pack's tiles are part of the pack: they go into the same database, counted in the same storage meter, removed with the same Delete button.
- **Shared tile rows.** Two packs for neighbouring regions overlap at the edges and share every low-zoom tile; `*packIds` makes deletion correct without counting.
- **A tile budget instead of a fixed zoom.** Tiles at z14 are ~5 to 50 KB; a 67 km corridor needs a few hundred, a district needs tens of thousands. The cap keeps packs under roughly 40 MB of tiles, matching PLAN 4.5's estimates.
- **Schema, not provider, is the contract.** Style, fonts and sprites assume the OpenMapTiles layer names. Any XYZ or self-hosted server in that schema works by changing the TileJSON URL; Protomaps' schema would need a different style, so it is noted as the alternative, not wired.

## What I learned

- Tile numbers typed from memory were wrong again (y 7315 vs the correct 7321 at z14 for Karla Caves). The fix was to compute the expectation independently in Python with the slippy-map formula before trusting either side. Same rule as topics 06 and 08: never assert a number nobody computed.
- Adding database version 3 broke the version-2 upgrade test from 8.4, which asserted `verno === 2`. An upgrade test should assert "at least this version"; the point is that the old rows survived, not the exact number.
- A zero-byte protobuf is a valid, empty vector tile, so the protocol can answer "nothing here" (204, 404, offline) with an empty buffer and MapLibre draws nothing instead of logging an error per tile.
- The budget maths: the demo corridor (0.3° × 0.25°) fits z14 in 268 tiles (a number I first typed as 420 from memory; the test now computes it); the Pune district preset (1.1° × 1.3°) is capped at z12 to stay under 2 500. OpenFreeMap serves z0 to z14 and its TileJSON names a dated path (`/planet/20261122_124456_pt/{z}/{x}/{y}.pbf`), which is why the template is read from the TileJSON at run time and remembered in `kv`, never hard-coded.
- OpenFreeMap's Liberty style has 111 layers over two sources; after the rewrite only the vector source remains and the hillshade raster layer is gone. The trimmed fixture keeps one layer per (type, source, source-layer) combination, 22 layers, enough to prove the rewrite without carrying 60 KB of JSON.
