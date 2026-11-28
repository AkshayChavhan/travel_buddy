# 04 · Saved and visited marks, and links back from the guide

## What is about to happen

Two small things that make the new screens feel connected to the rest of the app.

**Marks.** A new table `marks` (database version 2) holds one row per place the user has touched: `placeId`, `savedAt`, `visitedAt`, `updatedAt`. Timestamps, not booleans, because IndexedDB cannot index a boolean and "saved on 3 December" is more useful than "saved: true" anyway.

- Detail page: two toggles under Play, **Save** (bookmark) and **Visited** (tick).
- Nearby: a **Saved** chip in front of the category chips, filtering the list to saved places only.
- Home: a **Saved places** card listing them, newest first, each linking to its detail page.

**Links from the guide.** Every place the guide shows now has a way to its detail page: the cluster picker's buttons get a Details link beside them, the in-guide Nearby sheet's rows become links, and the announcement card gets a Details button under the text. The guide session is a module-level object (topic 05), so leaving the fullscreen guide for a detail page and coming Back does not stop the drive.

```
 version(1): places, packs, trips, announcedLog, settings, kv
 version(2): + marks  "placeId, savedAt, visitedAt"
                          ▲                      ▲
   detail toggles ────────┘      Nearby chip / Home card (useLiveQuery) ┘
```

## Why

- **A new Dexie version, never an edited old one.** Phones that installed version 1 upgrade in order; editing `version(1)` would make Dexie throw on those phones. The test opens a version-1 database, writes a place, then opens the same name as version 2 and checks both the old place and the new table.
- **Toggling writes or deletes a timestamp**, and a row with neither timestamp is deleted, so the table only ever holds places the user cares about. Queries like "all saved places" become an index scan (`where("savedAt").above("")`).
- **Cloud sync of marks stays out of v1** (PLAN non-goals); the table is local like trips. When sync arrives, `updatedAt` is the field it will need.
- **Links, not buttons, for navigation in the guide**, so a long-press or a middle-click behaves like any link, and the history stack brings the user back to the running guide.

## What I learned

- The upgrade test is the valuable one: it builds a plain Dexie database with topic 03's version-1 schema, writes a place and a setting, closes it, reopens it through `TravelBuddyDB`, and checks the old rows survive, `verno` is 2 and `marks` accepts a row. That is exactly what happens on a phone that installed the app last week.
- `where("savedAt").above("")` is the whole "all saved places" query: rows without the field are simply not in that index, so no boolean column and no filtering in JavaScript.
- Checked in the browser pane: Save on Karla Caves flips to "Saved", Home grows a "Saved places" card with Karla Caves, and the Nearby chip row gains a Saved toggle that narrows the 10 km list to Karla alone. In the demo drive the announcement card shows a Details link, the detail page opens, Back returns to the guide still Driving at 80 km/h, and the cluster picker's rows carry an info button each.
- The chip row squashed its chips together at 10 km (35 places, nine categories) because flex children shrink by default; `shrink-0` on each chip fixed it.
- With both the demo pack and the real pack on the phone, the cluster picker lists Karla Caves twice, once per pack, because their ids differ (`s:karla` vs `wd:Q6372431`). Real packs share Wikidata ids so this only happens with the hand-written demo pack; noted under topic 12 in case a cross-pack dedupe by name and distance is wanted.
