# 01 · The place library: what is around me, and how to say it

## What is about to happen

Topic 08 builds the screens you use when you are **not** driving: the Nearby list and the place detail page. Both need the same small set of helpers, so this sub-task builds and tests them before any screen exists. They live in `src/lib/place/`:

- `nearby.ts`
  - `placesAround(db, pos, radiusM)` — every stored place within a circle: a square bounding box around the point becomes a handful of geohash prefixes (the same `coverCells` the engine uses), IndexedDB returns the rows under those prefixes, then the exact distance filter trims the corners of the square. Result sorted nearest first, each row carrying its distance and bearing.
  - `groupByCategory(items)` — the list split into sections in the fixed category order (forts before temples before museums…), the order the Nearby screen shows them in.
  - `compassPoint(bearingDeg)` — "north-east", "south"… A standing person has no GPS heading, so "on your left" means nothing; a compass point still does.
- `narration.ts` — `narrationText(place, language, kind)` picks the right words for the situation: `"short"` for a Play button in a list (name, famous for, teaser), `"full"` for the detail page (adds the long script). Falls back to English when the pack has no text in the chosen language, as the engine already does.
- `narrator.ts` — the Narrator: play, pause, resume, stop **one place at a time**, with a tiny Zustand store saying which place is playing and whether it is paused. Every Play button in the app reads that store, so pressing Play on a second place stops the first and the first button flips back by itself. Speech goes through the shared `Speaker` from topic 05, so the guide and the Narrator can never talk over each other.

```
 position + radius ──▶ square bbox ──▶ geohash prefixes ──▶ places table ──▶ distance ≤ r ──▶ sorted, grouped
                                                                                    │
                                                 Play ──▶ Narrator.play(id, text) ──▶ Speaker.speak
                                                              │ store: { placeId, state }
                                           every Play button ◀┘  (only the playing one shows Pause)
```

## Why

- **Reuse the spatial index.** The engine already answers "what is within this box" with geohash prefixes (topic 04). The Nearby screen is the same question with no heading, so it borrows `lookaheadBbox(pos, null, 0, r)` instead of inventing a second index.
- **One Narrator for the whole app.** Without a shared "who is playing" state each list row would need its own, and two rows could believe they are both playing. The Speaker already enforces one utterance at a time; the store makes the buttons agree with it.
- **A sequence number guards the end-of-speech callback.** `Speaker.speak` resolves both when speech ends and when it is cancelled by the next `play`. Without a guard, the cancelled first narration would set the store back to idle just after the second one started.
- **Tested without a browser.** The same `FakeSynth` from topic 05 stands in for speech, and `fake-indexeddb` for the database, so `placesAround` is checked against the real 284-place pack from Pune to Khandala.

## What I learned

- Two test expectations typed from memory were wrong, the same trap as in topic 06: nothing else in the real pack lies within 2 km of Karla Caves (Shirvata Dam is the nearest at 3.4 km), and the hand-written demo pack has empty `script` fields while every one of the 284 real places has one. Both tests now read the fixture and assert what it actually contains.
- 44° is "north-east", not "north": the eight compass sectors are 45° wide and centred on the point, so the north sector runs from 337.5° to 22.5°. Obvious once written down, wrong on the first try.
- `placesAround` agrees exactly with a brute-force distance filter over all 284 places at 1, 2, 5 and 10 km, which is the whole point of the corner-trimming step after the geohash prefix query.
- The Narrator's sequence number earned its keep immediately: the test that starts a second place while the first is speaking fails without it, because the cancelled first `speak()` resolves and would reset the store.
