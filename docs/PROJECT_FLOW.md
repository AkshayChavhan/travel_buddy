# Project flow

Two loops run in this project: how **work** moves (the task loop) and how **data** moves (the runtime flow). Keep both current.

## 1. Task loop (how every piece of work happens)

```
 pick topic in docs/TASKS.md
          │
          ▼
 branch off main: NN_topic
          │
          ▼
 split the topic into small sub-tasks in TASKS.md (one commit each)
          │
          ▼
 ┌─ for each sub-task ──────────────────────────────────────────────────────┐
 │ write learning/NN_topic/MM_description.md  (what and why, before code)   │
 │          │                                                               │
 │          ▼                                                               │
 │ do the work, with short "why" comments in code                           │
 │   needs a key / account / decision? → row in docs/PENDING.md, use a      │
 │   placeholder, keep going (never stop)                                   │
 │          │                                                               │
 │          ▼                                                               │
 │ recheck the learning doc, fix drift, add "What I learned"                │
 │          │                                                               │
 │          ▼                                                               │
 │ TASKS.md → Done; ARCHITECTURE.md / PROJECT_FLOW.md if structure changed  │
 │          │                                                               │
 │          ▼                                                               │
 │ git commit (subject: NN_topic_MM_description_<short>, body: what + why)  │
 │ git push; first commit of the topic also opens the PR (gh pr create)     │
 └──────────────────────────────────────────────────────────────────────────┘
          │
          ▼
 all sub-tasks Done → git merge --no-ff locally → push main (branch is kept, never deleted)
          │
          ▼
 user reviews merged PR and learning docs later; corrections folded in at once
```

## 2. Runtime data flow (how data moves through the app)

Engine (topic 04), voice, session and guide screen (topic 05) and the server pack builder (topic 06) are built; the phone-side download arrives in topic 07. Flow from [../PLAN.md](../PLAN.md), with what exists marked ✔:

```
Online, before the trip
  user picks region / route ──▶ ✔ POST /api/packs/{region|corridor}
     ✔ requestKey → reuse if < 30 days  else  ✔ (corridor) OSRM route → 15 km buffer
     ✔ tile → Overpass + Wikidata box (+ class resolution) → entities + labels → Wikipedia (2 at a time, 429 retries)
     ✔ merge → category, score, template narration (en/hi/mr) → chunks of 500 → packs + pack_chunks (Postgres)
                            ──▶ phone downloads ✔ GET manifest + ✔ GET chunks (topic 07 does the download)
                            ──▶ IndexedDB + Cache Storage (topic 07)

Offline, during the trip
  ✔ GeoSource (watchPosition | replay | manual) ──▶ ✔ GuideSession.onFix
          ──▶ ✔ tracker (smooth, speed, heading) ──▶ ✔ mode (stopped / walking / driving)
          ──▶ ✔ geohash cells for the lookahead (+1 km halo) ──▶ ✔ placesInCells (IndexedDB)
          ──▶ ✔ candidates: distance, bearing, relative angle, corridor, score threshold
          ──▶ ✔ announcer policy (once per trip, cooldown, cluster vs single, pause, Nearby on stop)
          ──▶ ✔ store (card, badge, sheets) + ✔ Speaker queue (Web Speech) + ✔ trips / announcedLog rows
```

Update this section as each topic lands so it describes the real system, not the plan.
