# 04 · The on-device database (Dexie / IndexedDB)

## What is about to happen

The phone gets its database. Two layers are written:

1. **Domain types** in `src/lib/domain/`: `Place`, `Pack`/`PackManifest`, `Settings`, and the list of place categories. `Place` and `PackManifest` are Zod schemas, so the same definition validates downloaded JSON at runtime and gives TypeScript types.
2. **Dexie schema** in `src/lib/db/schema.ts`: one IndexedDB database named `travel-buddy`, version 1, with six tables, plus small query helpers in `queries.ts`.

```
 travel-buddy (IndexedDB)
 ├── places        id | geohash | category | score | *packIds        ← thousands of rows
 ├── packs         id | type | status                                ← one per download
 ├── trips         ++id | startedAt
 ├── announcedLog  ++id | tripId | placeId | [tripId+placeId]        ← "already said" memory
 ├── settings      key                                               ← one row per preference
 └── kv            key                                               ← singletons (entitlement token, last fix)
```

Only the fields after the table name are indexed; every other field on a row is stored but not searchable, which keeps writes fast.

## Why

- **Dexie over raw IndexedDB.** IndexedDB's API is callback-heavy and easy to get wrong; Dexie gives promises, typed tables, versioned migrations and the `startsWithAnyOf` query the spatial lookup needs.
- **Geohash as the spatial index.** A geohash is a string where sharing a prefix means being geographically close. Storing precision 7 (about 150 m cells) and indexing the string lets the engine ask "all places whose geohash starts with any of these 4 to 9 prefixes" with one indexed query, no spatial library on the phone (PLAN decision 11).
- **`*packIds` multi-entry index.** A place near a border can arrive in two packs. Instead of duplicating it, the row lists every pack it came with; deleting a pack removes only places that no other pack still needs.
- **Narration keyed by language.** `en` is required; other languages sit under `translations["hi"]` and so on. The pack download can include only the languages the user chose.
- **Settings one row per key.** Changing speech speed writes one tiny row; a newer app version with a new setting falls back to `DEFAULT_SETTINGS` for keys the phone has never stored.
- **Query helpers take `db` as a parameter** so tests can hand them a throwaway database (sub-task 3.5 does exactly that).

## What I learned

- Dexie's `EntityTable<T, "id">` type makes auto-increment and primary keys type-safe: `trips.add()` accepts a row without `id`.
- Constructing the Dexie instance at module import is safe during server rendering because no connection opens until the first query. The rule for later topics is: call queries only from client components or effects.
- Zod 4 is now in use (`zod@4`). `z.record(z.string(), schema)` needs both the key and value schema; the older single-argument form is gone.
