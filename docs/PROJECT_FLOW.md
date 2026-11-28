# Project flow

Two loops run in this project: how **work** moves (the task loop) and how **data** moves (the runtime flow). Keep both current.

## 1. Task loop (how every piece of work happens)

```
 pick task in docs/TASKS.md
          │
          ▼
 new topic? ──yes──▶ branch off main: NN_topic
          │ no
          ▼
 write learning/NN_topic/MM_description.md   (what and why, before touching code)
          │
          ▼
 do the work
          │
          ▼
 recheck the learning doc against what really happened, fix drift
          │
          ▼
 ask user to confirm the doc ──corrections──▶ fold in immediately
          │
          ▼
 TASKS.md → Done; ARCHITECTURE.md / PROJECT_FLOW.md updated if structure or data flow changed
          │
          ▼
 ask before commit ──"commit"──▶ git commit → git push → gh pr create against main
                                  message: NN_topic_MM_description_<ten word summary>
          │
          ▼
 merge the PR on GitHub (not locally)
```

## 2. Runtime data flow (how data moves through the app)

Not built yet. Planned flow from [../PLAN.md](../PLAN.md):

```
Online, before the trip
  user picks region / route ──▶ server builds pack (OSM + Wikidata + Wikipedia)
                            ──▶ phone downloads manifest + place chunks + tiles
                            ──▶ IndexedDB + Cache Storage

Offline, during the trip
  GPS fix ──▶ smooth ──▶ mode (stopped / walking / driving)
          ──▶ geohash lookahead query on IndexedDB
          ──▶ distance, bearing, relative angle
          ──▶ announcer policy (score threshold, once per trip, cooldown, cluster)
          ──▶ Web Speech utterance  or  cluster picker / nearby list
```

Update this section as each topic lands so it describes the real system, not the plan.
