# 04 · Photos that work offline

## What is about to happen

Two small additions so the place detail screen (topic 08) has pictures without network:

1. **A runtime cache rule in the service worker** (`src/app/sw.ts`): requests to `upload.wikimedia.org` and to Commons `Special:FilePath` are served cache-first from a cache named `wikimedia-images`, kept for 60 days from last use, at most 2 000 files. Once a photo has been seen, it shows offline.
2. **Warming after a download** (`src/lib/download/images.ts`): when a pack finishes, the first photo of every place with score ≥ 40 (best first, at most 150) is fetched through the page with `mode: "no-cors"`, three at a time. The worker intercepts those requests and fills the cache. Failures are ignored; the trip can start anyway.

```
 downloadPack done ──▶ imagesToWarm(places) ──▶ fetch(url, { mode: "no-cors" }) ×3 in parallel
                                                       │ intercepted by sw.ts
                                                       ▼
                                              cache "wikimedia-images" (CacheFirst, 60 d, 2 000)
```

## Why

- **Cache-first for images** because a photo of Karla Caves does not change; the cost of a stale image is nil and the cost of a network round trip on a highway is a blank card.
- **`no-cors`** because Wikimedia's CDN does not always send CORS headers for `<img>`-style requests. Opaque responses can still be cached (the `CacheableResponsePlugin` allows status 0) and displayed by an `<img>` tag; they just cannot be read by JavaScript, which is fine here.
- **Only important places, only one photo each, capped at 150.** A corridor pack has hundreds of places; warming every photo would cost tens of megabytes and minutes. The cap keeps a download to a few megabytes of images at most, while the threshold matches the places likely to be announced or tapped.
- **Expiry by last use** rather than by first fetch, so a pack a user keeps using keeps its photos.

## What I learned

- The build now precaches 42 files; the image rule is runtime-only and adds nothing to the install size.
- `serwist` exports `CacheFirst`, `ExpirationPlugin` and `CacheableResponsePlugin` directly; the rule is a plain object with a `matcher` function, placed **before** Serwist's defaults so the cross-origin catch-all does not claim these requests first.
- Real-browser verification of the cache belongs with the airplane-mode test (7.5): Vitest can test which URLs are chosen and how they are fetched, but not what the worker stores.
