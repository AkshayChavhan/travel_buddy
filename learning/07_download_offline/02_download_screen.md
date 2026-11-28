# 02 · The Download screen

## What is about to happen

The Download placeholder becomes four tabs:

| Tab | What it offers | What it calls |
|-----|----------------|---------------|
| Popular | packs the server has already built | `GET /api/packs`, then the download client |
| Region | eleven ready-made boxes (Lonavala, Pune district, Mumbai, Konkan, Nashik, Ajanta–Ellora, Goa, Bhopal–Sanchi, Jaipur, Agra, Delhi) with a rough place estimate | `POST /api/packs/region` |
| Trip | origin and destination with place-name suggestions, corridor width 5–30 km | `POST /api/packs/corridor` |
| City | one place and a radius 2–20 km | `POST /api/packs/city` (new route) |

Supporting pieces: `src/lib/download/regions.ts` (presets + estimate), `geocode.ts` and `/api/geocode` (a Nominatim proxy that sends the required User-Agent and spaces requests 1.1 s apart on behalf of all phones), `components/download/place-search.tsx` (debounced suggestions), and `lib/download/manager.ts` (request a build, then download; one `AbortController` per running download for pause).

```
 tap Download ──▶ manager.requestAndDownload(request)
                    ├─ "Preparing on server…"  POST /api/packs/<type>  (build or reuse)
                    └─ "Downloading…"          downloadPack(manifest)  → IndexedDB
```

## Why

- **Presets instead of a map picker.** Drawing a box on a map is fiddly on a phone and the map arrives in topic 09 anyway; named regions with a one-line hint are what a traveller actually thinks in. Each preset stays under the server's size limit (a test checks it).
- **Geocoding through our own route.** Nominatim's policy demands a User-Agent and at most one request per second per application. Enforcing that on the server means a hundred phones typing at once still produce one orderly queue, and responses are cached for a day.
- **Two stages shown on the button** ("Preparing on server…", "Downloading…") because a corridor build can take minutes and a silent spinner would look broken.
- **Languages follow the setting**: a Hindi user gets `["en", "hi"]`, English users only `["en"]`, keeping packs small.

## What I learned

- Nominatim's `jsonv2` rows use `category`/`type`/`addresstype`, not `class`; the parser was written from memory and corrected against the recorded fixture. Its bounding box is `[south, north, west, east]` as strings, the opposite order of ours.
- Verified by hand against the production build: the Popular tab listed the Pune–Khandala pack that the CLI had stored, Download fetched the manifest and one chunk, and IndexedDB ended with 284 places and the pack row `ready` with `chunksDone 1/1`.
- After the download nothing on screen changes except the button returning to "Download". The pack list with progress, pause, resume and delete is sub-task 7.3; this screen will show it at the top.
