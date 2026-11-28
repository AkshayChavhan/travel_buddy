# 05 · Zustand store skeleton and the first tests

## What is about to happen

Two things that every later topic leans on:

1. **A Zustand store for the live guide session** (`src/lib/store/guide-store.ts`). It holds what is true *right now* and is never persisted: session state (`idle → listening ⇄ speaking`, `paused`), travel mode, the latest GPS fix, the announcement being spoken, the last one (for Repeat) and the queue. Its actions are the state machine from PLAN 5.5.1.
2. **Vitest** with an in-memory IndexedDB (`fake-indexeddb`) so the Dexie code from sub-task 3.4 is tested for real, not mocked. Eight tests: four on the store's transitions, four on the database (geohash prefix lookup, pack deletion keeping shared places, settings defaults, Zod rejecting bad data).

```
 npm test
   vitest.config.ts  → environment node, "@/..." alias from tsconfig
   tests/setup/indexeddb.ts → import "fake-indexeddb/auto"  (runs before every file)
   tests/unit/guide-store.test.ts  4 tests
   tests/unit/db.test.ts           4 tests, each on a fresh database, deleted afterwards
```

## Why

- **Zustand for live state, Dexie for durable state.** Position and speech status change many times a second and must not touch disk; trips and the announced log must survive a reload. Keeping the two apart makes each simple.
- **The store is pure data plus transitions; no GPS, no speech inside it.** The engine (topic 04) and the voice module (topic 05) call its actions. That is what makes it testable in Node in milliseconds.
- **Tests on a real IndexedDB implementation** catch index definition mistakes (a wrong `stores()` string) that a mock would hide.
- **Fresh database per test** (`new TravelBuddyDB("test-<random>")`) instead of clearing tables, so tests cannot leak into each other.

## What I learned

- `vite-tsconfig-paths` is no longer needed: Vitest 5 / Vite resolve `tsconfig.json` paths natively with `resolve: { tsconfigPaths: true }`. Vitest printed the hint on the first run.
- `vitest@5` requires `@types/node` 22+ or 24+; the scaffold pinned `^20`, so the types moved to `^24` to match the installed Node 24.
- The sample geohashes typed from memory were wrong. The tests still passed because the prefix logic was self-consistent, which is a reminder that a test can pass while its fixture lies. They were recomputed with `ngeohash.encode(lat, lng, 7)` and the comment now says so. `ngeohash` is installed now; topic 04 uses it to cover the lookahead area with cells.
- Zustand's `set` with an updater that returns the same state (`pause()` while idle) is a cheap way to express "no-op in this state" without throwing.
