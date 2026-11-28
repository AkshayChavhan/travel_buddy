# 03 · Managing what is on the phone

## What is about to happen

- `components/download/pack-list.tsx` — every pack on the phone, read live from the `packs` table: name, place count, size, languages when ready; a progress bar with Pause while downloading; Resume when paused; Retry when failed; Delete (with a confirm) always. A compact variant without buttons sits on the Home screen's "Downloaded packs" card.
- `lib/download/storage.ts` — `navigator.storage.estimate()` for the "430 kB used of 1.4 GB available" line, `navigator.storage.persist()` requested before the first real download, and a `useStorage` hook.
- The Download screen shows the list under "On this phone" above the tabs; Home shows the compact list with a "Download more" button.

```
 packs table ──useLiveQuery──▶ PackList ──▶ rows with Pause / Resume / Retry / Delete
      ▲                                           │
      └──── downloadPack writes chunksDone ◀──────┘  manager.pause/resume/remove
```

## Why

- **The table is the single source of truth.** The download client (7.1) already writes every state change there; the list only has to read it. No events, no duplicated progress state, and the list is correct across tabs and after a reload.
- **Persistence is requested on the first download**, not on app start: browsers grant `persist()` more readily after a meaningful user action, and a user who only tried the demo has nothing worth protecting.
- **Deleting asks once.** Re-downloading a pack costs minutes of server work; a stray tap on a bin icon should not throw that away.
- **The storage line is honest**: when the browser has not granted persistence it says the data may be cleared under pressure, which is the truth on most phones until the app is installed.

## What I learned

- Dexie's `useLiveQuery` makes progress bars trivial: each chunk's transaction commits `chunksDone`, the hook re-runs, the bar moves. Nothing in the component knows that downloads exist.
- `navigator.storage.estimate()` reported 430 kB used after one 284-place pack and 1.4 GB available in the desktop browser pane; phones report less, which is why the line is shown at all.
- Verified by hand on the production build: the Download screen listed "Route 67 km · 284 places · 226 kB · en, hi" with a Delete button and the storage line; Home showed the same pack compactly with "Download more".
