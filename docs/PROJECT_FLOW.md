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

Engine (04), voice and guide screen (05), server pack builder (06), phone-side download with offline photos (07), the on-foot screens, Nearby and place detail (08), the offline map (09) and accounts with trial and billing (10) are built. Remaining: LLM polish (11), launch (12). Flow from [../PLAN.md](../PLAN.md), with what exists marked ✔:

```
Account (online when signing in or paying, offline everywhere else)
  /login ──email──▶ ✔ Auth.js magic link (Resend, or console + dev endpoint) ──▶ users row (createdAt = trial start) ──▶ JWT cookie
  ✔ GET /api/entitlement ──▶ computeEntitlement(users, subscriptions) ──▶ ES256 token ──▶ phone kv
  ✔ gates (Start guide, Download) ──▶ verify token with the bundled public key, no network ──▶ ok | /login?next | /locked
  Account ──Subscribe──▶ ✔ /api/billing/subscribe (Razorpay or fake) ──▶ Checkout ──▶ /api/billing/confirm
  Razorpay ──▶ ✔ /api/razorpay/webhook (signature, idempotent log) ──▶ subscriptions.status/period end ──▶ next token

Online, before the trip
  user picks region / route ──▶ ✔ POST /api/packs/{region|corridor}
     ✔ requestKey → reuse if < 30 days  else  ✔ (corridor) OSRM route → 15 km buffer
     ✔ tile → Overpass + Wikidata box (+ class resolution) → entities + labels → Wikipedia (2 at a time, 429 retries)
     ✔ merge → category, score, template narration (en/hi/mr) → chunks of 500 → packs + pack_chunks (Postgres)
                            ──▶ ✔ phone: GET manifest → GET chunks (500 places each, resumable per chunk)
                            ──▶ ✔ IndexedDB (places, packs) ──▶ ✔ map tiles for the pack's bbox (z0..cap, 6 at a time) → tiles table
                            ──▶ ✔ photo warming (wikimedia-images cache) + ✔ map style/sprites/glyphs warming (map-assets cache)

Offline, during the trip
  ✔ GeoSource (watchPosition | replay | manual) ──▶ ✔ GuideSession.onFix
          ──▶ ✔ tracker (smooth, speed, heading) ──▶ ✔ mode (stopped / walking / driving)
          ──▶ ✔ geohash cells for the lookahead (+1 km halo) ──▶ ✔ placesInCells (IndexedDB)
          ──▶ ✔ candidates: distance, bearing, relative angle, corridor, score threshold
          ──▶ ✔ announcer policy (once per trip, cooldown, cluster vs single, pause, Nearby on stop)
          ──▶ ✔ store (card, badge, sheets) + ✔ Speaker queue (Web Speech) + ✔ trips / announcedLog rows
          ──▶ ✔ Details links from card and sheets ──▶ /place/[id] (guide keeps running)

Offline, on foot (no session)
  ✔ watchPosition (or a pack's top place when refused) ──▶ ✔ placesAround: geohash square → IndexedDB → exact radius
          ──▶ ✔ Nearby tab: radius, category chips, search, Saved chip ──▶ rows with distance + compass point
          ──▶ ✔ Play guide (Narrator: one place at a time over the same Speaker)
          ──▶ ✔ /place/[id]: photos (worker cache), famous for, story, facts, nearby, sources; Save / Visited → marks table
          ──▶ ✔ Home: Saved places card (live query)

Offline, the map
  ✔ MapView (lazy MapLibre) ──style──▶ map-assets cache ──tiles──▶ tb:// protocol ──▶ tiles table (then network, then empty)
          ──▶ ✔ Map tab: clustered pins, position, place card · mini map on detail · Nearby radius circle · last trip route
```

Update this section as each topic lands so it describes the real system, not the plan.
