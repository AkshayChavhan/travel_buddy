# 02 · The Map tab

## What is about to happen

A fifth tab, **Map**, between Nearby and Download. It shows every place on the phone as a marker on a real vector map, clustered when zoomed out, with your position, and a card for the tapped place with Play guide and Details.

- `components/map/map-view.tsx` — the one MapLibre component the whole app will reuse (place detail and the trip trace come next). Props in, events out: `places`, `position`, `radiusM`, `path`, `fit` (a bbox to frame), `focus` (a point and zoom to fly to), `onSelectPlace`. It loads the rewritten style from 9.1, registers the `tb://` protocol once per page, and keeps three GeoJSON sources: places (with MapLibre's built-in clustering), position, path.
- `components/map/lazy-map.tsx` — `next/dynamic` with `ssr: false`. MapLibre is ~250 KB gzipped and needs `window`; nobody pays for it until a map is on screen, and the app shell stays small for the service worker to precache.
- `lib/map/map-store.ts` — a tiny store other screens write a focus request into ("show me this place") before navigating to the tab.
- `app/(tabs)/map/page.tsx` — the tab: all places from IndexedDB (live), GPS position, fit to the union of the downloaded packs' bboxes on first load, the selected-place card.

```
 places (IndexedDB) ──▶ GeoJSON "places" (cluster: true) ──▶ circles + counts, pins + labels
 useLocation ──────────▶ GeoJSON "position" ──▶ blue dot
 tap a pin ────────────▶ onSelectPlace(id) ──▶ card: name · category · distance · Play · Details
 style ◀── loadMapStyle (9.1) ◀── tb:// protocol (9.1)
```

## Why

- **One map component.** Three screens will show a map; one component with data-only props keeps MapLibre's imperative API in one file and the screens declarative.
- **Clustering by MapLibre, not by the engine.** The guide's cluster logic (800 m, topic 04) is about what to *say*; map clustering is about pixels at a zoom level. Different questions, different tools.
- **Fit to the packs, not to the world.** Opening the tab on a blank world map with two dots over India is the classic bad first impression; framing the downloaded packs shows the user what they have.
- **The card instead of a popup.** Popups are small and fiddly on a phone; a bottom card reuses the Play button and Details link that Nearby already has, so the behaviour is identical everywhere.

## What I learned

- It works end to end on the first real render: OpenFreeMap's Liberty basemap through the `tb://` protocol, the 284 real places plus the 18 demo places as clusters of 66, 2, 18 and 215 and one lone pin, framed to the packs' bboxes. Tapping the pin shows "Tikona Fort · Forts" with Play and Details; tapping a cluster eases in one zoom step.
- The parallel first tile requests each fetched the TileJSON before the first had written it to `kv` (two `/planet` requests in the log). One shared in-flight promise fixes it.
- MapLibre's `load` event took about ten seconds on the dev server: sprites and five glyph ranges come from the tile host through the service worker's default cross-origin rule. Sub-task 9.3 gives those their own cache-first rule so the second open is instant and offline works.
- Typing the click handler: MapLibre's `map.on("click", layerId, fn)` wants `MapMouseEvent & { features?: MapGeoJSONFeature[] }`; a hand-written feature shape fails the overload. Use the library's type and narrow `geometry.type` before reading coordinates.
- React's lint forbids `setState` inside an effect, so the selected pin is seeded from the focus request in `useState`'s initialiser and the effect only clears the request on unmount.
- The place card first covered the attribution control; the licences require it visible, so the card sits above it.
