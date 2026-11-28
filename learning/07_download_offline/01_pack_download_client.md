# 01 · The pack download client

## What is about to happen

`src/lib/download/pack-client.ts` is the phone's side of the pack API from topic 06:

- `fetchManifest(packId)` — `GET /api/packs/:id`, validated with the shared Zod schema. 404 and an unreadable manifest are final; 409 ("still building") and 5xx are retryable, and the error object says which.
- `downloadPack(db, manifest, { signal, onProgress })` — writes the pack row as `downloading`, then fetches chunks `0 … chunkCount−1`. Each chunk is validated row by row (a bad row is skipped, not fatal) and written to `places` **inside one transaction with the pack row's `chunksDone`**, so the database always agrees with itself. Abort → `paused`; any error → `error` with the message; success → `ready` with `downloadedAt`.
- Calling `downloadPack` again resumes from `chunksDone` unless the server's `version` changed, in which case it starts from chunk zero.
- `removePack` deletes a pack and only the places no other pack still needs.

```
 manifest ──▶ packs row { status: downloading, chunksDone: 0 }
 chunk 0 ──▶ tx: bulkPut(places, packIds merged) + chunksDone = 1 ──▶ onProgress
 chunk 1 ──▶ …                       ▲
 (network drops) ──▶ status: error   │
 downloadPack again ─────────────────┘ continues at chunk 1
```

The tests run against the real Pune–Khandala pack from 6.6 (284 places), re-chunked to 100 so there are several chunks, with a fake server that can fail a chunk once or be aborted mid-way.

## Why

- **Chunk-level resume** is the plan's promise (PLAN 4.5): on a patchy connection the phone never re-downloads what it already has. Progress is stored in the row, not in memory, so it survives a closed app.
- **Shared places merge their `packIds`** (a border town can be in two packs); deleting one pack must not remove the other's places. This was designed in 3.4 and is now exercised end to end.
- **The transaction** is what makes "resume" trustworthy: without it, a crash between writing places and updating `chunksDone` would either duplicate work or, worse, skip a chunk.
- **Validation per row** because a pack built last month may predate a schema tweak; losing one place is better than losing a download.

## What I learned

- Pack ids contain a colon (`corridor:6479…`), so the client URL-encodes them; the test's fake server had to decode the URL before matching. In production Next.js decodes the segment before it reaches the route handler, which is why the server never needed to care.
- Dexie's `bulkGet` on a list of ids returns `undefined` for missing ones; filtering those out before building the merge map keeps the code free of null checks later.
- Five of six tests passed first time because the schema, the queries and the fixture were all built and tested in earlier topics; the download client is mostly glue, which is how it should be.
