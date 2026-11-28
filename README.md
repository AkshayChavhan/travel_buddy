# Travel Buddy

An offline-first travel companion. Download a region or a route while online, then drive or walk: the app watches GPS and tells you, out loud, what famous places are coming up and what they are famous for. Stop, and it lists everything around you to explore.

- Product plan: [PLAN.md](PLAN.md)
- How work is done here: [CLAUDE.md](CLAUDE.md), [docs/PROJECT_FLOW.md](docs/PROJECT_FLOW.md)
- What is built so far: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Task board: [docs/TASKS.md](docs/TASKS.md)
- Things waiting on the owner: [docs/PENDING.md](docs/PENDING.md)
- Step-by-step learning notes: [learning/](learning/)

## Stack

Next.js 16 (App Router, Turbopack), TypeScript, Tailwind CSS 4, shadcn/ui, Serwist (service worker), Dexie (IndexedDB), Zustand, Turf.js, MapLibre GL + PMTiles, Web Speech API, Auth.js, Razorpay, Drizzle + Postgres, Vitest + Playwright.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. On the Guide screen, **Try a demo drive** replays a real stretch of the Mumbai–Pune Expressway over a built-in sample pack, so you can see and hear the guide without leaving your desk.

## Scripts

| Script | What it does |
|--------|--------------|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check (run a build first on a fresh clone) |
| `npm test` | Unit tests with Vitest |
| `npm run test:e2e` | Playwright end-to-end tests against the production build (`npm run build` first; it seeds the local database and starts the server itself, so stop any server already on port 3000) |
| `npm run seed:fixture` | Load the recorded Pune–Khandala pack into the local database so the Download screen has a real pack |
| `npm run pack:build -- …` | Build a pack from live sources (see the header of `scripts/build-pack.ts`) |
| `npm run icons` | Regenerate PWA icons from the SVG in `scripts/make-icons.mjs` |

## Environment

Copy `.env.example` to `.env`. Everything runs with no variables set: PGlite for the database, a committed development key pair for the entitlement token, a fixed dev session secret, magic links printed to the console (served by `/api/dev/magic-link` when `AUTH_DEV_LINKS=1`), fake billing with the same routes as Razorpay, and OpenFreeMap tiles. Production needs `DATABASE_URL`, `AUTH_SECRET`, the entitlement key pair, and Razorpay keys; see `docs/PENDING.md`.
