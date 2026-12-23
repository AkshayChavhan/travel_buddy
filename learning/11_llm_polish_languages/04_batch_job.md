# 04 · Polishing a whole pack at half price

## What is about to happen

One place at a time through `messages.parse` is fine for a smoke test; a pack has hundreds. The Message Batches API takes up to 100 000 requests, answers within hours, and bills half the usual price. `npm run pack:polish <packId>` is the job that uses it:

1. **Select**: load the pack's places; keep those with a Wikipedia article whose stored narration is missing or stale (input hash or model changed, 11.3). Build one request per place with the same `buildPolishParams` the direct call uses.
2. **Submit**: `client.messages.batches.create` with the requests; remember the batch in a `polish_jobs` row (batch id, pack id, which custom id is which place and hash) so the job survives a closed laptop.
3. **Wait**: poll `batches.retrieve` until `processing_status` is `ended` (every 30 s; most batches finish well within the hour).
4. **Apply**: stream `batches.results`; for each `succeeded` result parse the text block as JSON, validate it against the schema, tidy, and `saveNarrations`. Errored, expired or cancelled results are counted and left for the next run (their rows stay missing, so they are selected again).
5. **Rebuild**: read the pack's chunks, `applyNarrations`, write the chunks back with `finishPack`, add `hi` and `mr` to the manifest's languages, and bump the version so phones download the new text.

The CLI also has `--direct --limit N` for a handful of places through `messages.parse` (full price, immediate), which is how the first real sample will be looked at once a key exists.

```
 pack chunks ──▶ placesToPolish (has article, not yet polished) ──▶ batches.create ──▶ polish_jobs row
                                                      wait ◀──── batches.retrieve (ended?)
 batches.results ──▶ JSON.parse + schema ──▶ narrations ──▶ applyNarrations ──▶ finishPack (version + languages)
```

## Why

- **Batches are the plan's choice for a reason**: 50% off, no rate-limit juggling, and nothing is waiting on the answer; packs are built before trips, not during.
- **The job is resumable by construction.** The `polish_jobs` row holds everything needed to apply a batch later; a place whose result failed simply stays unpolished and is picked up next time. There is no state in memory that matters.
- **Same request builder as the direct path**, so a request that worked in a smoke test is byte-identical in the batch, and the cached system prompt is shared across every request in it.
- **No key, no run, clearly said.** Without credentials the CLI prints the PENDING instruction and exits with a distinct code. Everything up to the network call is unit-tested with a fake batch client on an in-memory database.

## What I learned

- The batch test drives the whole job on an in-memory pack with a fake Batches client: three requests submitted, two succeed, one errors; the two are stored and applied, the pack's chunks are rewritten with Hindi and Marathi, the manifest gains the languages and a `+p…` version, and the failed place is the only one selected on the next run.
- The pack:polish CLI exits with code 2 and a one-line instruction when there are no credentials, so a build script cannot mistake "not configured" for "nothing to do".
