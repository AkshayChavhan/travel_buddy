# 05 · The announcer policy

## What is about to happen

`announcer.ts` is the decision maker: every tick it receives the current candidates and answers "what, if anything, should be said now?" It returns at most one action and the updated memory of the trip.

| Action | When |
|--------|------|
| `speak` | A single place worth announcing, not announced before, cooldown elapsed, nothing else being spoken |
| `cluster` | Three or more unannounced places within 800 m of each other and within 1.5 km of the traveller: offer a choice, mark them all as announced |
| `nearby` | Mode just became `stopped`: open the Nearby list once for this stop |

```
 tick ──▶ stopped? ──▶ nearby once, done
            │ no
            ▼
         remove already-announced
            │
         paused? ──▶ hold (remember) or drop, done
            │ no
            ▼
         merge anything held during the pause
            │
         busy or cooldown? ──▶ nothing, done
            │ no
            ▼
         nearby group (≥3 within 1.5 km)? ──▶ cluster
            │ no
            ▼
         top single by score, then distance ──▶ speak
```

Cooldowns: 20 s driving, 10 s walking, none when stopped.

## Why

- **Once per trip.** The `announced` set is the whole memory. A place seen again after a wrong turn is not repeated; the user has the Repeat button for that. The set is persisted to the `announcedLog` table by the caller (topic 05) so a reload mid-trip does not re-announce everything.
- **At most one action per tick.** The policy never queues several things; the next tick decides again with fresh positions. This keeps it stateless about speech and makes tests one-line assertions.
- **Clusters are always offered as clusters, never member by member.** A group 5 km away lets a single place 2 km away go first, because the single will be passed first; once the group is within 1.5 km, or nearer than the best single, it wins. *(Corrected in 4.6: the first version spoke a far group's best member as a single when nothing else was around, which shrank the group below three and lost the picker.)*
- **`withinM` gate (added in 4.6).** The engine feeds candidates from a halo beyond the lookahead so groups form early; the announcer speaks only places whose along-road distance is within the real lookahead.
- **Pause behaviour is a setting.** `hold` remembers places that went by during the pause and offers them on resume (the most important first); `drop` forgets them. Both are plan options (PLAN 7, Settings).
- **No timers inside.** The caller passes `now`; the tests use a synthetic clock and never wait.

## What I learned

- The first version blocked the very first announcement: `lastSpokenAt` started at 0, so at `now = 0` the cooldown check `0 − 0 < 20 000` was true. `Number.NEGATIVE_INFINITY` is the honest initial value for "never spoken". A test that starts the clock at zero is a good habit precisely because it catches this.
- Returning a fresh copy of `Set` and `Map` state on every call (never mutating the input) costs nothing at this size and makes the function safe to retry or replay.
