# 02 · Settings: persistence hook and screen

## What is about to happen

The Settings placeholder becomes the real screen, and the app gets its first live link between IndexedDB and React:

- `src/lib/db/hooks.ts` — `useSettings()` uses Dexie's `useLiveQuery` so any change to the `settings` table (from this tab, another tab, or the guide's quick controls later) re-renders the screen. It returns defaults until the database answers. `updateSetting(key, value)` writes one row.
- `src/lib/voice/speaker.ts` — a lazily created, page-wide `Speaker` (`getSpeaker()`), plus `useVoices(lang)` which re-reads the installed voices on the browser's `voiceschanged` event.
- `src/lib/i18n/languages.ts` — the languages offered (English, Hindi, Marathi) with the speech tag to use for each (`en-IN`, not `en-US`, so Indian place names are pronounced better).
- `src/app/(tabs)/settings/page.tsx` — language, voice, speed slider with **Test voice**, detail level, pause behaviour, mute, lookahead, units, and a category filter. Every control writes straight to the database; there is no Save button.

```
 Settings screen ──updateSetting──▶ IndexedDB `settings` (one row per key)
        ▲                                   │
        └────────── useLiveQuery ◀──────────┘   (also feeds the guide in 5.3)
```

## Why

- **Write-through, no Save button.** A traveller changes speed with one hand on a bumpy road; the change must stick immediately. One row per key keeps each write tiny.
- **Live query rather than local state.** The guide screen's quick controls (speed stepper, language switch, mute) will write the same rows; both screens staying in sync for free was a plan requirement (PLAN 7).
- **Test voice uses the same `Speaker` as the guide**, so what you hear in Settings is what the road will sound like, including the chosen voice and rate.
- **Speech tags per language** are kept in a table instead of being derived, because the best voice for Hindi text is `hi-IN`, and for English narration about Indian places it is `en-IN` rather than the browser's default.

## What I learned

- **Base UI's Select shows raw values unless given `items`.** The first render showed "en" and "__default" in the closed dropdown; `SelectValue` renders the label from the `items` map passed to the root, not from the matching `SelectItem`. Both selects now pass `items`.
- **Sliders in Base UI return a number, not an array**, when they have one thumb; the handler accepts both shapes to be safe.
- **Hidden radio inputs are not clickable by reference** in the browser automation; clicking the visible label worked. Playwright's `getByLabel` will be the robust choice in e2e tests.
- Verified by hand: choosing "Detailed", reloading, and reading IndexedDB showed `{ key: "verbosity", value: "detailed" }` and the radio still selected.
