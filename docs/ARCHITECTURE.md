# Architecture

Current state: **no code yet**. This file tracks the system as it actually exists. The intended design is in [../PLAN.md](../PLAN.md) section 2; as each topic lands, the relevant part moves from "planned" to "built" here.

## Built

- **Next.js 16.4 app** (App Router, TypeScript, Tailwind 4, Turbopack, Cache Components) under `src/app/`. Scripts: `dev`, `build`, `start`, `lint`, `typecheck`. (topic 03)
- **UI layer:** shadcn/ui v4 (Base UI) components in `src/components/ui/`, with `xl` button sizes for driving. Route group `(tabs)` carries the bottom tab bar (Home, Download, Nearby, Settings); `guide`, `login`, `locked` are fullscreen. All planned screens exist as placeholders. (topic 03)

## Planned (summary of PLAN.md)

```
Phone (PWA)                                 Server (Next.js route handlers)
┌──────────────────────────────┐            ┌──────────────────────────────┐
│ Guide engine (pure TS)       │            │ /api/packs/region            │
│ Spatial index: geohash in    │  download  │ /api/packs/corridor          │
│   IndexedDB (Dexie)          │ ◀────────  │ /api/place/[id]              │
│ Voice: Web Speech API        │  online    │ Pack builder:                │
│ Map: MapLibre + PMTiles      │   only     │  Overpass → Wikidata →       │
│ Service worker (Serwist)     │            │  Wikipedia → score → summary │
└──────────────────────────────┘            └──────────────────────────────┘
```

Rule of the design: everything that needs the network runs on the server at pack-build time. The phone only does geometry, lookups and speech, so offline and online behave the same.

## Decision log

| Date | Decision | Why |
|------|----------|-----|
| 2026-11-28 | Adopt the CLAUDE.md learning-doc loop before any code | Documentation trail is a goal of the project, not a by-product |
| 2026-11-28 | Claude runs the whole git loop (commit, push, PR, merge) without asking; one small commit per sub-task; merge commits, never squash | User wants to learn from the history later, not approve each step |
