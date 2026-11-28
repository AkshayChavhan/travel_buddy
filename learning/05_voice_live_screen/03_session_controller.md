# 03 · The guide session controller

## What is about to happen

`src/lib/guide/session.ts` is the conductor. The UI calls `start`, `stop`, `pause`, `resume`, `repeat`, `more`, `choose`; everything else happens inside:

```
 GeoSource ──fix──▶ GuideSession.onFix
                        │ engine.tick(fix, { busy, paused })
                        ▼
              store.setEstimate / setCandidates
                        │ actions
          ┌─────────────┼─────────────────┐
        speak        cluster            nearby
          │             │                  │
      say(text)   showCluster + say    showNearby
          │
        queue ──drain──▶ Speaker.speak ──end──▶ store.endSpeaking ──▶ next in queue
          │
     announcedLog row, trip distance and path, counters
```

Supporting pieces:

- `geo-source.ts` — the same interface for three sources: the browser's `watchPosition`, a timed replay of pre-computed fixes (for the desktop demo), and a manual source the tests drive by hand. *(Corrected in 5.5: the replay keeps the fixes' own timestamps instead of re-stamping to wall time, so the engine's cooldowns stay in route seconds.)*
- `wake-lock.ts` — takes the screen wake lock and re-takes it when the tab becomes visible again.
- The Zustand store grows the fields the screen needs: `estimate`, `candidates`, `cluster`, `nearby`, `error`, and `current` / `last` announcements with a title for the card.

## Why

- **One queue, one utterance at a time.** The announcer already limits itself to one action per tick, but Repeat, Tell me more and cluster choices arrive from the UI too. The session's queue serialises all of them; `interrupt = true` (for user-initiated speech) clears the queue and cancels the current sentence first, because a tap means "now".
- **`busy` is derived from the store**, not tracked separately, so the engine's view ("is something being said?") is the same as the screen's.
- **Muted or no speech engine still "reads" for a while** (50 ms per character, max 4 s). Without that, every announcement would end instantly and the cooldown would be the only thing pacing the guide; with it, the screen card stays up long enough to read.
- **Persistence happens here**, not in the engine: trip row on start, path point every 100 m, distance, announced count, log rows per announcement. The engine stays pure.
- **Dependencies are injected** (database, speaker, geo source, wake lock) so the test can run a whole trip with a fake voice and a hand-driven GPS in about a second.

## What I learned

- Writing `session.repeat()` and then asserting on the fake engine synchronously fails: `say()` cancels the current utterance, whose promise resolves on a microtask, and only then does `drain()` start the next one. One `await` of a zero-timeout fixes the test and is also the honest description of the behaviour.
- The store's earlier `queue`, `enqueue`, `pause` and `resume` were removed: the queue belongs to the session (it owns the Speaker), and pause/resume are session operations that set `session: "paused"`. The old store test was rewritten rather than patched.
- The test feeds a fix every two seconds and lets each utterance "finish" after five fixes. That reproduces a real pace closely enough that the same places are announced as in the engine replay, including the Lonavala cluster and the Nearby list on stopping.
