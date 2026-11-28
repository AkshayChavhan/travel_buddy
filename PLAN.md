# Travel Buddy: Offline-First Location Guide PWA

A Next.js Progressive Web App that acts as a spoken travel companion. The traveller downloads a region or a trip corridor while online. Afterwards the app works fully offline: it watches GPS, detects whether the user is driving, walking or stopped, and announces nearby famous places with what they are famous for. When several places cluster together it shows a picker so the user chooses what to hear about.

---

## 1. Product scope

### 1.1 Core user stories

| # | As a traveller I want to… | Mode |
|---|---------------------------|------|
| U1 | Hear "On your left, 5 km ahead: Bhimbetka Caves, famous for 30,000-year-old rock paintings" while driving on a highway | Driving |
| U2 | Get richer, slower narration about places within a few hundred metres while walking in a town or inside a heritage site | Walking |
| U3 | When I stop, see everything near me (temple, museum, viewpoint, cave) and tap one to hear the full guide | Stopped |
| U4 | Download a state, district, city or a route corridor before my trip so the whole thing works without network | Online prep |
| U5 | Open a place and read details, see photos, opening hours, entry fee, "famous for", history, nearby places | Any |
| U6 | Install the app to my phone home screen and have it feel native (fullscreen, icon, splash) | Any |
| U7 | Choose my narration language and voice | Any |
| U8 | Mark places as visited or saved, and keep a trip log | Any |
| U9 | Pause, resume, stop or repeat what the guide just said with one big button, without looking at the screen for long | Any |
| U10 | Make the voice slower or faster, and switch narration language mid-trip | Any |
| U11 | Sign up or log in quickly (Google, or email link) and get my packs and settings back on a new phone | Online |
| U12 | Use everything free for 10 days, then pay ₹50 a month to keep using the guide | Online |
| U13 | Keep using the guide offline during a trip even if my subscription renews or expires while I have no network | Offline |

### 1.2 Place categories (v1)

Historical monuments and forts, temples and religious sites, museums and science centres, caves, forests, national parks and wildlife sanctuaries, waterfalls and viewpoints, UNESCO sites, dams and lakes, famous markets and food streets, memorials and planetariums.

### 1.3 Explicitly out of scope for v1

- Turn-by-turn navigation (the user keeps using Google Maps or similar; Travel Buddy runs beside it)
- Cloud sync of trips and visited places (accounts exist for login and billing only; sync is a later phase)
- User-generated content and reviews
- Live traffic, weather, booking

---

## 2. Architecture overview

```
┌──────────────────────────── Phone (PWA) ─────────────────────────────┐
│  Next.js App Router UI (React, Tailwind)                             │
│  Entitlement gate (signed token cached in IndexedDB, checked offline) │
│  ┌───────────────┐ ┌────────────────┐ ┌──────────────┐ ┌──────────┐  │
│  │ Guide Engine  │ │ Spatial Index  │ │  Voice (TTS) │ │ Map View │  │
│  │ mode detect   │ │ geohash in     │ │ Web Speech   │ │ MapLibre │  │
│  │ announce rules│ │ IndexedDB      │ │ API          │ │ +PMTiles │  │
│  └───────┬───────┘ └───────┬────────┘ └──────────────┘ └────┬─────┘  │
│          │                 │                                 │        │
│  ┌───────┴─────────────────┴─────────────────────────────────┴─────┐  │
│  │ Storage: IndexedDB (Dexie) for places/packs/trips/settings      │  │
│  │          Cache Storage for app shell, images, map tiles         │  │
│  └─────────────────────────────┬───────────────────────────────────┘  │
│  Service Worker (Serwist): precache shell, runtime cache, bg download │
└────────────────────────────────┬─────────────────────────────────────┘
                                 │ HTTPS, only while online
┌────────────────────────────────┴─────────────────────────────────────┐
│  Next.js Route Handlers (server, same repo)                           │
│  /api/packs/region   → build or serve a cached region pack            │
│  /api/packs/corridor → route + buffer + places along the route        │
│  /api/place/[id]     → full detail (long text, images, hours)         │
│  /api/auth/*         → Auth.js: Google sign-in, email magic link      │
│  /api/billing/*      → Razorpay subscription create + webhook         │
│  /api/entitlement    → signed token: trial/active until <date>        │
│  Pack builder pipeline: OSM Overpass → Wikidata → Wikipedia → score   │
│                         → "famous for" summary → compact JSON         │
│  Postgres (Drizzle): users, subscriptions, entitlements, built packs  │
└──────────────────────────────────────────────────────────────────────┘
```

Key principle: **all intelligence that needs the network runs at download time on the server**. The phone only does geometry, lookups and speech, so offline behaviour is identical to online behaviour.

---

## 3. Tech stack

| Concern | Choice | Why |
|---------|--------|-----|
| Framework | Next.js 15, App Router, TypeScript | Requested. Server routes for the pack builder, static shell for the PWA |
| UI | Tailwind CSS + shadcn/ui | Fast, accessible components; large touch targets for driving mode |
| State | Zustand | Small, works well with background GPS loop |
| PWA / Service worker | Serwist (`@serwist/next`) | Maintained successor of next-pwa; Workbox-based precache and runtime strategies |
| Local DB | Dexie.js (IndexedDB) | Indexed queries, bulk inserts, versioned schema, large storage budget |
| Geo math | Turf.js (`distance`, `bearing`, `buffer`, `booleanPointInPolygon`) + `ngeohash` | Battle-tested, tree-shakeable |
| Map | MapLibre GL JS + PMTiles (Protomaps) | Vector tiles, single-file region extracts cacheable offline, no API key |
| Routing (prep only) | OSRM public demo or Valhalla; fallback: straight-line corridor | Only needed online to compute a trip corridor |
| Voice | Web Speech API `speechSynthesis` | On-device voices work offline on iOS Safari and Android Chrome. No audio files to store |
| Validation | Zod | Pack schema validation on both server and client |
| Server DB | Postgres via Drizzle (Neon free tier; SQLite for local dev) | Users, subscriptions, entitlements, cached packs |
| Auth | Auth.js v5 (NextAuth) with Drizzle adapter: Google sign-in + email magic link | Free, runs inside Next.js, no third-party dashboard; phone OTP can be added later via an SMS provider |
| Payments | Razorpay Subscriptions (plan: ₹50 / month) with webhooks | Indian provider: UPI AutoPay, cards, net banking; Stripe India is the fallback if a Razorpay account cannot be opened |
| Entitlement | Short signed JWT (`jose`) issued by the server, cached on device | Lets the offline app verify "paid until <date>" without network |
| Optional summariser | Claude API (`@anthropic-ai/sdk`, model `claude-opus-5-5`) | Turn raw Wikipedia and Wikidata into a one-line "famous for" and a 60-second spoken script, done once per place at build time |
| Testing | Vitest (engine, scoring), Playwright (PWA install, offline mode) | Engine logic is pure functions, easy to unit test |
| Hosting | Vercel (app + routes) or any Node host; Postgres on Neon or Supabase | Zero-config Next.js deploy |

---

## 4. Data sources and the pack builder

### 4.1 Sources (all free and open)

| Source | What we take | Access |
|--------|-------------|--------|
| OpenStreetMap via Overpass API | Place geometry, name, category tags (`tourism=*`, `historic=*`, `natural=cave_entrance`, `amenity=place_of_worship`, `leisure=nature_reserve`, `boundary=national_park`, `waterway=waterfall`), `wikidata=*`, `wikipedia=*`, opening hours, fee, website | Overpass QL over HTTPS, rate limited |
| Wikidata | Structured facts: instance of, inception/built year, heritage designation (UNESCO, ASI), architectural style, religion, elevation, area, image, sitelink count (popularity proxy) | SPARQL endpoint + entity JSON |
| Wikipedia REST API | Summary extract, full article sections, thumbnail, page views (popularity) | `/page/summary/{title}`, `/page/mobile-sections`, Pageviews API |
| Wikivoyage | Region-level "see" and "do" lists, local tips | MediaWiki API |
| Wikimedia Commons | Photos (thumbnail 320 to 640 px) | Thumb URLs, cached in Cache Storage |

### 4.2 Place record schema (what lands on the phone)

```ts
type Place = {
  id: string;               // "osm:n123" or "wd:Q456"
  name: string;
  localName?: string;       // name in local script
  lat: number; lng: number;
  geohash: string;          // precision 6, used as spatial index
  category: Category;       // enum: fort, temple, museum, cave, park, waterfall, ...
  famousFor: string;        // ONE sentence, max ~120 chars, spoken while driving
  teaser: string;           // 2 to 3 sentences, spoken while walking
  script: string;           // 60 to 90 second narration, played on demand when stopped
  facts: {                  // structured, shown on detail screen
    built?: string; by?: string; heritage?: string[];
    style?: string; religion?: string; area?: string; elevation?: string;
  };
  practical?: { hours?: string; fee?: string; bestTime?: string; website?: string };
  images: string[];         // Commons thumb URLs (cached offline)
  score: number;            // 0 to 100 importance; drives announce thresholds
  visibleFromRoadKm?: number; // optional: how far away it is still worth announcing
  sources: { wikidata?: string; wikipedia?: string; osm?: string };
};
```

### 4.3 Importance score

The score decides what gets announced at 80 km/h versus what only appears in the stopped list.

```
score = 30 * norm(wikipedia sitelink count)
      + 25 * norm(log monthly pageviews)
      + 20 * heritage bonus (UNESCO 20, national monument 15, state 8)
      + 15 * category weight (fort/UNESCO/park high, small shrine low)
      + 10 * has image and has article
```

Thresholds: driving announces score ≥ 55, walking ≥ 30, stopped list shows everything within radius sorted by score.

### 4.4 "Famous for" generation

1. **Template first (no LLM).** Build a sentence from Wikidata claims: `"{heritage} {category} from {century}, known for {notable feature}"`. Works for most places and is deterministic.
2. **LLM polish (optional, server-side, at build time).** For places with a Wikipedia article, send the summary plus the structured facts to Claude and ask for three outputs in a strict JSON schema: `famousFor` (≤120 chars), `teaser` (2 to 3 sentences), `script` (60 to 90 seconds, conversational, no lists). Use structured outputs so the response always parses. Run through the Message Batches API for a whole region at 50% cost. Store results in the server DB so each place is summarised once.
3. **Translation.** Same call can produce Hindi, Marathi, and other languages. Store per-language fields; the pack download includes only the languages the user picked.

### 4.5 Pack types

| Pack | How defined | Typical size |
|------|-------------|--------------|
| Region | User picks state, district, or draws a bounding box on the map | 2,000 to 15,000 places, 5 to 40 MB JSON + 20 to 80 MB tiles |
| Corridor | User enters origin and destination; server fetches route, buffers 15 km each side, pulls places inside | 300 to 2,000 places, 1 to 6 MB + 10 to 30 MB tiles |
| City walk | Radius 5 km around a point, max detail, all languages | 200 to 800 places, 2 to 5 MB |

Packs are built once on the server, stored as gzipped JSON plus a manifest (bbox, place count, version, build date, languages). The phone downloads the manifest first, then the places in chunks of 500 so a dropped connection can resume. Map tiles come as a PMTiles range request set cached through the service worker.

---

## 5. The guide engine (runs on the phone, pure TypeScript)

### 5.1 Position and mode detection

- `navigator.geolocation.watchPosition` with `enableHighAccuracy: true`.
- Smooth with a short rolling window (last 5 fixes) to remove GPS jitter.
- Heading: use the fix's `heading` when speed > 3 m/s, otherwise compute bearing from the last two smoothed points. Fall back to device orientation when stopped.
- Mode is derived from speed with hysteresis so it does not flap:

| Mode | Enter when | Lookahead | Radius | Announce threshold |
|------|-----------|-----------|--------|--------------------|
| Stopped | speed < 1 km/h for 20 s | none | 2 km (or 500 m in dense areas) | show list, speak only on tap |
| Walking | 1 to 8 km/h | 300 m | 400 m | score ≥ 30 |
| Driving | > 20 km/h for 10 s | 3 to 10 km, scales with speed | corridor ±4 km from heading | score ≥ 55 |

### 5.2 Candidate lookup

Every 2 seconds (or every 50 m moved):
1. Compute the geohash cells covering the lookahead box (precision 5 for driving, 6 for walking).
2. Query Dexie `places.where('geohash').startsWithAnyOf(cells)`.
3. For each candidate: distance (Turf), bearing, relative angle `rel = bearing − heading` normalised to −180..180.
4. Keep those with `distance ≤ lookahead` and, in driving mode, `|rel| ≤ 100°` (ahead or beside, not behind).

### 5.3 Direction phrasing

| rel angle | Phrase |
|-----------|--------|
| −20..20 | "straight ahead" |
| 20..70 | "ahead on your right" |
| 70..110 | "on your right" |
| −70..−20 | "ahead on your left" |
| −110..−70 | "on your left" |

Distance rounded: ≥ 2 km to nearest 0.5 km, < 2 km to nearest 100 m, < 300 m say "right here".

### 5.4 Announcement policy

- Each place is announced at most once per trip (persisted in `announcedLog` with timestamp).
- Priority queue sorted by score, then distance. Only one utterance at a time; a 20 s cooldown between utterances in driving mode so the guide never talks over itself.
- If **3 or more** candidates are within 1 km of each other: do not announce them individually. Say "Several places coming up on your left: a fort, two temples and a museum. Tap to choose." and show the **cluster picker** (big buttons, sorted by score). Clustering uses simple distance grouping (DBSCAN-lite with 800 m epsilon).
- When mode switches to Stopped, open the **Nearby** screen automatically with every place inside the radius, grouped by category, each with a "Play guide" button.
- A place passed without being announced (because of cooldown) is dropped once `rel` goes behind the user.

### 5.5 Voice

- `speechSynthesis.speak(new SpeechSynthesisUtterance(text))` with `lang` and a user-chosen voice from `getVoices()`.
- Utterance text is `"{direction}, {distance}: {name}. {famousFor}"` in driving mode, `teaser` in walking mode, `script` on demand.
- iOS requires the first `speak()` to happen inside a user gesture; the "Start guide" button satisfies this and then keeps the synthesis session alive.
- Audio ducking: nothing to do; the OS handles mixing with music or navigation.

### 5.5.1 Playback controls

The guide is a small state machine so every button has one clear meaning:

```
          start guide
  Idle ───────────────▶ Listening (GPS on, nothing speaking)
                              │ announcement due
                              ▼
                          Speaking ──── utterance ends ───▶ Listening
                           │   ▲
                     pause │   │ resume
                           ▼   │
                          Paused
  Stop from any state ───▶ Idle (GPS off, queue cleared, wake lock released)
```

| Control | What it does | How |
|---------|--------------|-----|
| Pause / Resume | Freezes the current sentence and the announcement queue; GPS keeps running so nothing is missed, announcements pile up and are replayed as a cluster list on resume | `speechSynthesis.pause()` / `resume()`. iOS Safari pauses unreliably, so the fallback is `cancel()` plus re-speaking the remainder of the text from the last spoken word boundary (`onboundary` event) |
| Stop | Ends the guide session entirely: stop speaking, clear the queue, stop GPS, release the wake lock | `speechSynthesis.cancel()` and tear down the session |
| Repeat | Says the last announcement again, in full | Keep the last utterance text in state; speak it again |
| Tell me more | Plays the longer `teaser` or `script` for the place just announced | Same queue, higher priority |
| Speed | Speech rate from 0.7× to 1.5× in 0.1 steps; default 1.0 | `utterance.rate`; applied to the next utterance and, on change during speech, by cancel and re-speak |
| Language | Switch narration language; takes effect from the next announcement | Picks the matching `famousFor` / `teaser` / `script` field from the pack and a matching voice from `getVoices()`; if the pack has no text in that language, falls back to English and says so once |
| Mute | Announcements still queue and show on screen, nothing is spoken | Skip `speak()`, keep the visual card |

Controls live in a fixed bar at the bottom of the Guide screen as large buttons (minimum 64 px tall) so they can be hit without looking. Pause/Resume is the biggest. Where the browser supports it, the Media Session API maps headphone and steering-wheel play/pause buttons to Pause/Resume and "next" to Repeat; Web Speech does not register as media on every platform, so this is best-effort.

### 5.6 Keeping the app alive

- Screen Wake Lock API while a guide session is active, with a dark high-contrast "driving mode" screen showing the next place card in large text.
- Honest limitation: a PWA on iOS stops receiving GPS when the screen locks or the app goes to background. On Android Chrome it degrades too. The app must tell the user to keep it in the foreground, or offer a "dashboard mode" with the screen on. A native wrapper (Capacitor) is the path to true background operation and is listed as a later phase.

---

## 6. Offline strategy (PWA)

| Asset | Strategy |
|-------|----------|
| App shell (HTML, JS, CSS, fonts, icons) | Precache at install via Serwist manifest; `skipWaiting` + user-visible "Update available" toast |
| Place data | IndexedDB via Dexie, written by the download flow, never by the service worker |
| Place images | `CacheFirst` runtime route for `upload.wikimedia.org` thumbs, max 2,000 entries, 60 days |
| Map tiles (PMTiles) | Range requests cached per region through a dedicated cache; cleared when a pack is deleted |
| API calls | `NetworkOnly` for pack building; `StaleWhileRevalidate` for place detail refresh |
| Downloads | Background Fetch API where supported (Android Chrome) for large packs; fallback to chunked `fetch` with resume state stored in IndexedDB |
| Storage budget | Request `navigator.storage.persist()`; show used and available space with `estimate()`; warn above 80% |

Manifest: `display: standalone`, `orientation: any`, theme colour, maskable icons, shortcuts ("Start guide", "Nearby"). Install prompt captured with `beforeinstallprompt` and surfaced as an "Add to home screen" button; iOS gets a how-to sheet.

---

## 6A. Accounts, trial and billing

### 6A.1 Rules

| Rule | Value |
|------|-------|
| Sign-up required | Yes, before the first pack download. Browsing the landing page and the demo needs no account |
| Trial | 10 days from the moment the account is created, full features, no card needed |
| Price after trial | ₹50 per month inclusive of GST, auto-renewing, cancel any time from the Account screen |
| Grace period | 3 days after a failed renewal before the guide is locked, so a trip is never interrupted by a bank hiccup |
| What locks | Starting a guide session, downloading new packs. Already-downloaded packs stay readable, and the Account screen always opens so the user can pay |
| Refunds | Policy page required by Razorpay; default proposal: full refund within 7 days of first charge, none after |

### 6A.2 Sign-up and login

Auth.js v5 inside Next.js with the Drizzle adapter on Postgres. Two methods at launch: **Google** (one tap, most Indian Android users are signed in already) and **email magic link** (no password to forget). Phone-number OTP is the most familiar method in India but costs money per SMS, so it is a later addition once there are paying users. Sessions are JWT cookies so they survive offline.

### 6A.3 Subscription lifecycle

```
 sign up ──▶ trial (10 days) ──▶ [day 8, 9, 10: reminder banner]
                                       │
                 ┌─────────────────────┴──────────────────────┐
                 ▼                                            ▼
      subscribe via Razorpay                            trial ends, no payment
      (UPI AutoPay / card)                                     │
                 │                                             ▼
                 ▼                                   locked: guide + downloads off,
      active ──monthly charge ok──▶ active           packs readable, pay to unlock
                 │
          charge fails
                 ▼
      past_due (3-day grace, guide still works)
                 │
        ┌────────┴────────┐
        ▼                 ▼
  retry succeeds      grace over
  → active            → locked
```

Server tables: `users`, `subscriptions` (razorpay_subscription_id, status, current_period_end), `webhook_events` (idempotency). Razorpay webhooks consumed: `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`. Every webhook is verified with the Razorpay signature and stored before processing so a replay cannot double-apply.

### 6A.4 Offline entitlement

The app must work on a highway with no signal, so the paywall cannot call the server on every guide start. Instead:

1. Whenever the app is online and logged in, it fetches `/api/entitlement`, a JWT signed by the server containing `userId`, `status` (`trial` | `active` | `past_due` | `locked`) and `validUntil` (period end plus the 3-day grace).
2. The token is stored in IndexedDB. Starting a guide offline checks the token's signature with the server's public key (bundled in the app) and that `now < validUntil`.
3. The token is refreshed silently whenever network is available, and before any pack download.
4. Device clock tampering is accepted as a known small leak; the token's `validUntil` is capped at 35 days so it cannot be stretched indefinitely.

### 6A.5 Money and compliance

- Razorpay fee is about 2% plus GST per transaction, so ₹50 nets roughly ₹47 to ₹48.
- GST: digital services attract 18%. **Decided: ₹50 is inclusive of GST.** The customer is charged exactly ₹50; of that, ₹7.63 is GST and ₹42.37 is the pre-tax price, from which Razorpay's fee (about ₹1 to ₹1.20) is deducted. The Razorpay plan amount is ₹50 and invoices show the GST split.
- Razorpay activation needs KYC, a bank account for payouts, and public Terms, Privacy and Refund pages. These are logged in `docs/PENDING.md`; development proceeds in Razorpay **test mode** with test keys until then.

---

## 7. Screens

0. **Landing / Login** — One-paragraph pitch, "Try free for 10 days" button, Continue with Google, or email magic link. Shown only when logged out.
1. **Home** — Start guide (large), last trip, downloaded packs summary, storage meter. Trial banner from day 8 ("3 days left, ₹50/month after").
1a. **Account** — Email, plan status (trial ends on / active until / past due / locked), Subscribe or Manage button (Razorpay checkout), cancel, invoices, log out, delete account. Opens even when locked.
1b. **Locked** — Shown instead of the guide when entitlement is over: what is locked, what still works, Pay ₹50 button.
2. **Download** — Tabs: Region (map with state and district search) / Trip (origin and destination) / City walk. Shows estimated size and places count before confirming. Progress with pause and resume.
3. **Guide (live)** — Fullscreen, dark, large type. Shows mode badge, current speed, next announcement card (name, distance, direction arrow, famous for). Bottom control bar with big buttons: Pause/Resume, Stop, Repeat, Tell me more, Mute, plus a speed stepper and a language quick-switch (see 5.5.1). Cluster picker slides up when needed.
4. **Nearby** — List grouped by category with distance and direction, filters, "Play guide" per item. Opens automatically when stopped.
5. **Place detail** — Hero image carousel, "Famous for", facts grid, practical info, full narration with play button, nearby places, visited and saved toggles, source attribution (required by Wikipedia CC BY-SA and OSM ODbL).
6. **Trips** — Past trips with announced and visited places on a map.
7. **Settings** — Narration language (which languages are in the pack is shown), voice per language, speech speed (0.7× to 1.5×, with a "Test voice" button), verbosity (brief or detailed), what happens on Pause (hold announcements vs drop them), announce categories, units, lookahead distance, clear cache. The speed and language settings here are the same values the quick controls on the Guide screen change; both write to the same `settings` table.

---

## 8. Project structure

```
travel-buddy/
├── app/
│   ├── (shell)/layout.tsx          # manifest link, theme, install prompt
│   ├── page.tsx                    # Home
│   ├── download/page.tsx
│   ├── guide/page.tsx
│   ├── nearby/page.tsx
│   ├── place/[id]/page.tsx
│   ├── trips/page.tsx
│   ├── settings/page.tsx
│   ├── sw.ts                       # Serwist service worker
│   ├── login/page.tsx
│   ├── account/page.tsx
│   ├── locked/page.tsx
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── billing/subscribe/route.ts      # creates Razorpay subscription, returns checkout params
│       ├── billing/webhook/route.ts        # verifies signature, stores event, updates subscription
│       ├── entitlement/route.ts            # signs the offline entitlement JWT
│       ├── packs/region/route.ts
│       ├── packs/corridor/route.ts
│       └── place/[id]/route.ts
├── lib/
│   ├── engine/                     # pure TS, unit tested
│   │   ├── mode.ts                 # speed → mode with hysteresis
│   │   ├── geo.ts                  # distance, bearing, relative angle, geohash cover
│   │   ├── candidates.ts           # lookahead query + filtering
│   │   ├── cluster.ts              # grouping nearby places
│   │   ├── announcer.ts            # policy, queue, cooldown, once-per-trip
│   │   └── phrase.ts               # direction and distance wording, i18n
│   ├── db/
│   │   ├── schema.ts               # Dexie tables: places, packs, trips, announcedLog, settings (language, voice, rate, verbosity, pauseBehaviour)
│   │   └── queries.ts
│   ├── voice/tts.ts
│   ├── auth/                       # Auth.js config, session helpers
│   ├── entitlement/                # token verify (public key), gate hook used by guide + download
│   ├── download/                   # manifest fetch, chunked resume, tile caching
│   └── map/                        # MapLibre setup, PMTiles protocol
├── server/
│   ├── sources/overpass.ts
│   ├── sources/wikidata.ts
│   ├── sources/wikipedia.ts
│   ├── pipeline/score.ts
│   ├── pipeline/famousFor.ts       # template + optional Claude polish
│   ├── pipeline/buildPack.ts
│   ├── billing/razorpay.ts         # SDK wrapper, webhook signature check
│   └── db/                         # Drizzle schema: users, subscriptions, webhook_events, packs, places
├── components/                     # UI
├── public/manifest.json, icons/
└── tests/                          # Vitest (engine), Playwright (offline, install)
```

---

## 9. Delivery phases

| Phase | Duration | Deliverable | Done when |
|-------|----------|-------------|-----------|
| 0. Setup | 2 to 3 days | Next.js + TS + Tailwind + Serwist + Dexie + Zustand scaffold, CI, lint, manifest, icons | App installs on Android and iOS, passes Lighthouse PWA audit |
| 1. Guide engine | 1 week | `lib/engine/*` with full unit tests, fed by a GPS simulator (replay a GPX file) and a hand-written sample pack of 50 places | Simulated drive produces correct left/right/ahead announcements in the console |
| 2. Voice + live screen | 5 to 6 days | TTS, driving-mode screen, mode badge, wake lock, session state machine with Pause/Resume, Stop, Repeat, Tell me more, Mute, speed stepper, language switch, once-per-trip log | Real drive test with the sample pack announces places correctly; every control works with the screen glanced at for under a second |
| 3. Pack builder | 1.5 weeks | Overpass + Wikidata + Wikipedia fetchers, scoring, template "famous for", region and corridor routes, server cache | Can build a pack for one Indian state and one 300 km highway corridor |
| 4. Download + offline | 1 week | Download screen, chunked resume, IndexedDB import, image caching, storage meter, airplane-mode test | Full guide run with network disabled |
| 5. Nearby + cluster picker + detail | 1 week | Stopped-mode list, cluster sheet, place detail with narration script | Tap-to-hear flow works for a city centre |
| 6. Map | 4 to 5 days | MapLibre + PMTiles per pack, place markers, trip trace | Map renders offline for a downloaded region |
| 7. Accounts, trial, billing | 1.5 weeks | Auth.js with Google + magic link, users and subscriptions tables, Razorpay test-mode subscription + webhooks, entitlement JWT, offline gate on guide and downloads, Account and Locked screens, trial banners | Full cycle in test mode: sign up, trial countdown, subscribe, webhook flips status, offline guide start honours cached token, failed charge enters grace then locks |
| 8. LLM polish + languages | 1 week | Batch summarisation job, structured outputs, Hindi and one regional language, voice selection | "Famous for" reads naturally; narration in two languages |
| 9. Polish + launch | 1 week | Trips history, settings, attribution screens, error states, analytics-free telemetry toggle, Playwright offline suite, deploy | Public URL, installable, documented |

Total: roughly 10 weeks for one developer. Phases 1, 3 and 7 are independent and can run in parallel with more people. Phase 7 is placed late so the engine and packs are proven before money is involved, but the `settings` table and the entitlement gate hook are stubbed in Phase 0 so nothing has to be retrofitted.

---

## 10. Risks and mitigations

| Risk | Impact | Mitigation |
|------|--------|-----------|
| iOS suspends PWA geolocation and audio in background | Guide goes silent when the screen locks | Wake lock + dashboard mode; clear onboarding message; Capacitor wrapper in a later phase |
| Overpass and Wikidata rate limits | Pack builds fail or are slow | Server-side cache of built packs; build popular regions ahead of time; queue with backoff; self-host Overpass later if volume grows |
| Sparse or noisy OSM data in rural areas | Missed or misnamed places | Merge Wikidata entities with coordinates that have no OSM node; show source and "report issue" |
| GPS heading unreliable below ~10 km/h | Wrong left/right in walking mode | Use device compass when slow; soften phrasing to "nearby" when heading confidence is low |
| Battery drain with high-accuracy GPS and screen on | User turns it off | Adaptive polling interval by speed; dim driving screen; show battery tip |
| TTS voice quality varies by device and language | Poor experience in regional languages | Let the user pick from installed voices; offer pre-rendered audio for top 500 places per pack as a later option |
| `speechSynthesis.pause()` is unreliable on iOS Safari | Pause button appears to do nothing or resume restarts the sentence | Track the last spoken word boundary and implement Pause as cancel + re-speak the remainder on Resume |
| Razorpay account not activated in time (KYC, policy pages) | Cannot charge real money | Build and test everything in Razorpay test mode; launch with the trial only if needed; Stripe India as fallback |
| Users expect to pay without an account, or distrust Google sign-in | Drop-off at sign-up | Keep landing page and demo open; magic link needs only an email; phone OTP added once revenue covers SMS cost |
| Subscription renews while offline | User fears being locked mid-trip | 3-day grace inside the entitlement token; packs stay readable when locked |
| Licensing | Legal | Attribution screen for OSM (ODbL), Wikipedia (CC BY-SA), Wikidata (CC0), Commons per-image licence stored with the URL |

---

## 11. Decisions already made

- **No turn-by-turn navigation.** Travel Buddy complements the user's map app.
- **All network-dependent processing happens at pack build time on the server.** The phone never needs the network during a guide session.
- **Web Speech API over stored audio.** Keeps packs small and works offline on both platforms.
- **Template "famous for" first, LLM polish second.** The app is useful even if the LLM step is skipped or budget-limited.
- **Geohash in IndexedDB instead of a spatial library.** Simple, fast enough for tens of thousands of places, no WASM dependency.
- **Accounts and a paid subscription are in v1** (reversing the first draft). Sign-up before first download, 10-day free trial, ₹50/month via Razorpay, offline entitlement token with 3-day grace. Login and billing only; cloud sync of trips stays out of v1.

## 12. Open questions for you

1. Which regions first? Starting with one Indian state and one highway corridor keeps phase 3 realistic.
2. Languages for v1 narration: English plus Hindi, or also a regional language?
3. Do you want the LLM polish step from day one, or ship the template version first and add it in phase 7?
4. Hosting preference: Vercel plus Neon Postgres, or self-hosted?
5. Refund policy: accept the proposed "full refund within 7 days of first charge"?
