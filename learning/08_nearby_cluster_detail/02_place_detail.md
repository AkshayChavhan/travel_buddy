# 02 · The place detail screen

## What is about to happen

`/place/[id]` stops being a placeholder. The route file stays a server component (it only unwraps `params` inside Suspense, as Cache Components require) and hands the id to a client component, `components/place/place-detail.tsx`, which reads the place live from IndexedDB and shows, top to bottom:

1. **Hero photos** — the pack's Wikimedia images in a swipeable strip (CSS scroll-snap, no library). A place without photos gets a plain coloured header so the layout never jumps.
2. **Name, local name, category badge**, then **Famous for** in the user's narration language (Hindi if the pack has it and Settings says so, English otherwise) and the teaser.
3. **Play the story** — one big button driven by the Narrator from 8.1: Play → Pause → Resume, with Stop beside it. The spoken text is the "full" narration (famous for, teaser, script).
4. **Facts** grid (built, by, style, religion, heritage, area, elevation) and **Practical** rows (hours, fee, best time, website), each only when the pack knows it.
5. **The story** — the full script as text, for reading while someone else listens.
6. **Nearby** — the eight closest other places within 5 km, each linking to its own detail page with distance and compass direction.
7. **Sources** — the attribution Wikipedia (CC BY-SA 4.0), Wikidata (CC0) and OpenStreetMap (ODbL) require, linking to the exact article, entity and OSM object this place came from.

Two more states: a skeleton while IndexedDB answers, and "Not on this phone" with a link to Download when the id is unknown (a stale link after a pack was deleted).

```
 /place/[id] (server, Suspense) ──id──▶ <PlaceDetail> (client)
       usePlace(id) ──▶ places table         useNearby(place, 5 km) ──▶ placesAround
       useNarrator() ──▶ Narrator store      useSettings() ──▶ language
```

## Why

- **Plain `<img>`, not `next/image`.** The service worker caches Wikimedia photos by their exact URL (topic 07). `next/image` would route them through `/_next/image?url=…`, a different URL the cache has never seen, and the photo would vanish offline. A comment in the code says so, because the lint rule will keep suggesting the swap.
- **The route stays a server component.** Reading `params` is the only server work; everything else is phone-side data, so the client component does the rest. This keeps the static shell prerenderable and the detail page cached by the service worker like any other route.
- **Attribution is not optional.** Wikipedia text is CC BY-SA, OSM data is ODbL; both require credit and a link where the content is shown. Putting it at the bottom of every detail page is the simplest way to be compliant on every place at once.
- **Nearby on the detail page reuses `placesAround`** with the place itself excluded. The same helper powers the Nearby tab in 8.3, so a fix in one place fixes both.

## What I learned

- Checked in the browser pane at phone width against the real pack: Karla Caves shows three photos (a 330 px thumbnail first, then the full Commons files), the Hindi local name, the "Monument of National Importance" fact, the 870-character story, five nearby lakes and dams with compass directions ("3.5 kilometres north-west"), and the three source links. Play flips to Pause with a Stop button beside it and `speechSynthesis.speaking` is true.
- The teaser for Karla ends "It is just 10." because the Wikipedia extract literally reads "10. 9 Kilometers" and the sentence splitter from topic 06 stops at the first full stop. The fix belongs to topic 11 (LLM polish) where the narration text is regenerated anyway; noted on the task board.
- Base UI's `Button` warns at render when it is given `render={<Link />}` and still believes it is a native button. The first fix, telling it `nativeButton={false}`, silenced the warning but made Base UI stamp `role="button"` on the `<a>`, and the PWA end-to-end test immediately failed to find the "Start guide" *link*. The right pattern is the one shadcn documents: a plain `<Link>` styled with `buttonVariants(...)`, which keeps link semantics. Home, the not-on-this-phone state and the guide's Details links all use it now.
- The browser pane's `get_page_text` returned only the tab bar for this page, so screenshots were the proof, not extracted text. The end-to-end test in 8.5 asserts on roles and headings, which do not have that problem.
