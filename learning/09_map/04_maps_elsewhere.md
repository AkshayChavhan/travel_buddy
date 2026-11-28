# 04 · Maps on the other screens

## What is about to happen

The Map tab exists; now the screens that talk about a place or an area get a way to it.

- **Place detail** gets a small, non-interactive map under the facts: the place pinned at the centre, the basemap around it. Tapping it opens the Map tab centred and zoomed on that place with its card already open.
- **Nearby** gets a **Show on map** button next to the radius picker. It opens the Map tab centred on the anchor (your position, or the pack's top place when browsing) with the chosen radius drawn as a circle, so "within 5 km" becomes visible.
- Both go through the focus store from 9.2 (`useMapStore.setFocus`) followed by a navigation; the Map tab consumes the request once and reverts to "frame the packs" on the next plain visit.
- `zoomForRadius(radiusM)` picks a zoom that fits the circle on a phone screen: 1 km → 14, 2 km → 13, 5 km → 12, 10 km → 11.

```
 Place detail ──tap mini map──▶ setFocus({ center, zoom 15, placeId }) ──▶ /map (card open)
 Nearby ──Show on map──▶ setFocus({ center: anchor, zoom: zoomForRadius(r), radiusM: r }) ──▶ /map (circle drawn)
```

## Why

- **The same MapView, non-interactive.** The mini map is `MapView` with `interactive={false}` and one place; no second component, no screenshots of maps. It costs one more map instance only on the detail screen, and only after MapLibre is already loaded once.
- **A store, not URL parameters.** A focus request is transient UI intent; putting `?lat=&lng=&r=` in the URL would make the Map tab's own bookmark and the bottom-tab link carry stale state. The store is consumed on arrival and forgotten.
- **Zoom from radius, computed.** Each zoom level halves the metres per pixel, so `14 − log2(r / 1 km)` lands the circle at about the same screen size whatever the radius.

## What I learned

- The first version read the focus request live from the store and cleared it on unmount. In development React runs every effect twice (mount, cleanup, mount), so the cleanup wiped the request before the camera effect used it and the Map tab opened on the packs view instead of on Karla Caves. The page now snapshots the request once in `useState`'s initialiser and clears the store in a plain effect; verified: tapping the mini map opens the Map tab at street zoom with the card open, and "Show on map" from Nearby draws the 2 km circle around the anchor with the pins inside.
- MapLibre's compact attribution control opens itself on a small map and covered half of the 176 px mini map. Still maps now get `attributionControl: false` and a one-line credit under them; the interactive Map tab keeps the control.
- The mini map costs nothing extra to load once MapLibre is on the page, but it is a second WebGL context; phones allow a handful, so no screen should ever show more than two maps.
