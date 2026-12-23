# Tasks

Status values: `Todo`, `In progress`, `Done`. Every topic is split into small sub-tasks before work starts; each sub-task ends in exactly one commit and has its own learning doc. Topics not yet started list only their headline here and get split when they begin.

## 01_claude_code_rules

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 1.1 | Adopt CLAUDE.md rules and create the docs skeleton | Done | [01_adopt_rules.md](../learning/01_claude_code_rules/01_adopt_rules.md) |
| 1.2 | Make the git loop autonomous, require small commits with explanatory messages | Done | [02_autonomous_git_small_commits.md](../learning/01_claude_code_rules/02_autonomous_git_small_commits.md) |
| 1.3 | Initialise git, create GitHub remote, first PR and merge | Done | [03_init_git_and_remote.md](../learning/01_claude_code_rules/03_init_git_and_remote.md) |
| 1.4 | Move to the user's own repo, author commits as the user only, strip AI trailers | Done | [04_own_repo_and_author_identity.md](../learning/01_claude_code_rules/04_own_repo_and_author_identity.md) |
| 1.5 | Merge PRs locally so merge commits carry the user's email | Done | [05_merge_locally.md](../learning/01_claude_code_rules/05_merge_locally.md) |
| 1.6 | Never delete branches; log user-only needs in docs/PENDING.md instead of stopping | Done | [06_keep_branches_and_pending_log.md](../learning/01_claude_code_rules/06_keep_branches_and_pending_log.md) |

## 02_plan_refinement

Plan changes requested after review, before code starts.

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 2.1 | Add language, speech speed, repeat, pause and stop controls to the plan | Done | [01_voice_controls_and_settings.md](../learning/02_plan_refinement/01_voice_controls_and_settings.md) |
| 2.2 | Add sign-up/login, 10-day trial and ₹50/month subscription to the plan | Done | [02_accounts_trial_billing.md](../learning/02_plan_refinement/02_accounts_trial_billing.md) |

## 03_app_scaffold (PLAN Phase 0)

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 3.1 | Create Next.js app (16.4) with TypeScript, ESLint, Tailwind; README | Done | [01_create_next_app.md](../learning/03_app_scaffold/01_create_next_app.md) |
| 3.2 | Add shadcn/ui and base layout with large touch targets | Done | [02_shadcn_and_base_layout.md](../learning/03_app_scaffold/02_shadcn_and_base_layout.md) |
| 3.3 | Add PWA manifest, icons, Serwist service worker with app-shell precache | Done | [03_pwa_manifest_and_service_worker.md](../learning/03_app_scaffold/03_pwa_manifest_and_service_worker.md) |
| 3.4 | Add Dexie database schema (places, packs, trips, announcedLog, settings, kv) and Zod domain types | Done | [04_dexie_schema.md](../learning/03_app_scaffold/04_dexie_schema.md) |
| 3.5 | Add Zustand store skeleton and Vitest setup with passing tests | Done | [05_zustand_store_and_vitest.md](../learning/03_app_scaffold/05_zustand_store_and_vitest.md) |
| 3.6 | Verify the PWA in a real browser with Playwright e2e tests (manifest, service worker, offline reload, tab bar) | Done | [06_pwa_verification.md](../learning/03_app_scaffold/06_pwa_verification.md) |

## 04_guide_engine (PLAN Phase 1)

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 4.1 | Geo math: distance, bearing, relative angle, geohash cover of the lookahead area | Done | [01_geo_math.md](../learning/04_guide_engine/01_geo_math.md) |
| 4.2 | Position smoothing and travel-mode detection with hysteresis | Done | [02_mode_detection_and_tracker.md](../learning/04_guide_engine/02_mode_detection_and_tracker.md) |
| 4.3 | Candidate lookup and direction/distance phrasing | Done | [03_candidates_and_phrasing.md](../learning/04_guide_engine/03_candidates_and_phrasing.md) |
| 4.4 | Clustering of nearby places | Done | [04_clustering.md](../learning/04_guide_engine/04_clustering.md) |
| 4.5 | Announcer policy: thresholds, once per trip, cooldown, priority queue | Done | [05_announcer_policy.md](../learning/04_guide_engine/05_announcer_policy.md) |
| 4.6 | GPX replay simulator, sample pack, end-to-end engine test on a simulated drive | Done | [06_replay_and_engine.md](../learning/04_guide_engine/06_replay_and_engine.md) |

## 05_voice_live_screen (PLAN Phase 2)

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 5.1 | Text-to-speech wrapper: voices, rate, pause/resume with iOS fallback, cancel; tested with a fake engine | Done | [01_tts_wrapper.md](../learning/05_voice_live_screen/01_tts_wrapper.md) |
| 5.2 | Settings persistence hook and the Settings screen (language, voice, speed, verbosity, pause behaviour, categories, units, lookahead) | Done | [02_settings_screen.md](../learning/05_voice_live_screen/02_settings_screen.md) |
| 5.3 | Guide session controller: geolocation, wake lock, IndexedDB place source, engine → store → voice, trips and announced log | Done | [03_session_controller.md](../learning/05_voice_live_screen/03_session_controller.md) |
| 5.4 | Guide screen: dark fullscreen, mode and speed, announcement card, control bar, cluster picker, in-guide Nearby sheet | Done | [04_guide_screen.md](../learning/05_voice_live_screen/04_guide_screen.md) |
| 5.5 | Demo drive from the sample pack and a Playwright test of the guide screen | Done | [05_demo_drive_and_e2e.md](../learning/05_voice_live_screen/05_demo_drive_and_e2e.md) |

## 06_pack_builder (PLAN Phase 3)

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 6.1 | Overpass fetcher: query for a bbox, parse elements into raw places; recorded-fixture tests | Done | [01_overpass_fetcher.md](../learning/06_pack_builder/01_overpass_fetcher.md) |
| 6.2 | Wikidata fetcher: class-filtered box query, batch entities, claims to facts, labels per language, sitelink count | Done | [02_wikidata_fetcher.md](../learning/06_pack_builder/02_wikidata_fetcher.md) |
| 6.3 | Wikipedia fetcher: summary extract, thumbnail, monthly pageviews, plain-text body | Done | [03_wikipedia_fetcher.md](../learning/06_pack_builder/03_wikipedia_fetcher.md) |
| 6.4 | Scoring, category mapping, template "famous for", merge into the Place schema | Done | [04_merge_score_template.md](../learning/06_pack_builder/04_merge_score_template.md) |
| 6.5 | Pack pipeline, server database (Drizzle + Postgres via PGlite locally, Neon in production), region/corridor/city requests, API routes, CLI | Done | [05_pipeline_db_api.md](../learning/06_pack_builder/05_pipeline_db_api.md) |
| 6.6 | Build a real Pune–Khandala corridor pack, fix what it exposed (Wikidata timeouts, wrong class ids, Wikipedia 429s, template flaws), keep it as a fixture | Done | [06_real_pack.md](../learning/06_pack_builder/06_real_pack.md) |

## 07_download_offline (PLAN Phase 4)

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 7.1 | Pack download client: manifest, chunked fetch with resume, import into IndexedDB, progress; tested with the real pack fixture | Done | [01_pack_download_client.md](../learning/07_download_offline/01_pack_download_client.md) |
| 7.2 | Download screen: popular packs, region presets, trip (geocoded origin/destination), city; request a build and download | Done | [02_download_screen.md](../learning/07_download_offline/02_download_screen.md) |
| 7.3 | Downloaded packs management: progress, pause/resume, delete, storage meter, persistent storage; Home packs card | Done | [03_pack_management.md](../learning/07_download_offline/03_pack_management.md) |
| 7.4 | Image caching: service worker runtime cache for Wikimedia images, warm the cache for top places on download | Done | [04_image_cache.md](../learning/07_download_offline/04_image_cache.md) |
| 7.5 | Airplane-mode end-to-end test: seed the real pack, download it, go offline, check shell, pack, photos and the demo drive | Done | [05_offline_e2e.md](../learning/07_download_offline/05_offline_e2e.md) |

## 08_nearby_cluster_detail (PLAN Phase 5)

Branch `08_nearby_cluster_detail`. Goal: the tap-to-hear flow. Stop anywhere, see what is around, tap a place, read and hear its story.

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 8.1 | Place library: places around a point (geohash square), category grouping, compass direction, narration text per situation, and a Narrator (play/pause/stop one place at a time over the shared Speaker) with unit tests | Done | [01_place_library.md](../learning/08_nearby_cluster_detail/01_place_library.md) |
| 8.2 | Place detail screen: hero photo, famous for, facts grid, practical info, full narration with Play, nearby places, source attribution (Wikipedia CC BY-SA, Wikidata CC0, OSM ODbL), not-on-this-phone state | Done | [02_place_detail.md](../learning/08_nearby_cluster_detail/02_place_detail.md) |
| 8.3 | Nearby screen: live location (permission states), radius picker, category chips, name search, grouped list with distance and direction, Play guide per row, browse-a-pack fallback when location is unavailable | Done | [03_nearby_screen.md](../learning/08_nearby_cluster_detail/03_nearby_screen.md) |
| 8.4 | Saved and visited marks (Dexie v2 `marks` table), toggles on detail, Saved filter on Nearby, Saved card on Home; Details links from the guide's cluster sheet, Nearby sheet and announcement card | Done | [04_marks_and_guide_links.md](../learning/08_nearby_cluster_detail/04_marks_and_guide_links.md) |
| 8.5 | End-to-end test with a mocked GPS position over the real pack: Nearby list, filter, detail, narration button, save; recheck docs and architecture | Done | [05_nearby_e2e.md](../learning/08_nearby_cluster_detail/05_nearby_e2e.md) |
| 8.6 | Fix forward after the merge: the PWA offline test's unknown-URL step hits the Next router bounce consistently now; record the reproduction (`scripts/offline-probe.mjs`), relax the assertion to "inside the app", hand the investigation to topic 12 | Done | [06_offline_bounce_fix_forward.md](../learning/08_nearby_cluster_detail/06_offline_bounce_fix_forward.md) |

## 09_map (PLAN Phase 6)

Branch `09_map`. Goal: a map that renders offline for a downloaded pack, with the pack's places on it, and the last trip's trace. Vector tiles come from an OpenMapTiles-schema XYZ source (OpenFreeMap by default, no key; self-hosting is the production path, see PENDING) through a custom `tb://` protocol that reads IndexedDB first.

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 9.1 | Map library: tile maths (tiles covering a bbox per zoom, zoom cap by area), Dexie v3 `tiles` table shared across packs, the `tb://` protocol (store first, network second), style loader that rewrites the hosted style onto the protocol; unit tests | Done | [01_map_library.md](../learning/09_map/01_map_library.md) |
| 9.2 | Map tab: MapLibre view loaded on demand, pack places as clustered markers, your position, tap a marker for a card with Play and Details, fit to the downloaded packs | Done | [02_map_tab.md](../learning/09_map/02_map_tab.md) |
| 9.3 | Offline tiles per pack: download the covering tiles after the places (progress, pause/resume, delete with the pack), service worker caches the style, fonts and sprites, warm them | Done | [03_offline_tiles.md](../learning/09_map/03_offline_tiles.md) |
| 9.4 | Maps on the other screens: mini map on place detail, "Show on map" from Nearby with the radius, map focus store | Done | [04_maps_elsewhere.md](../learning/09_map/04_maps_elsewhere.md) |
| 9.5 | Trip trace: Home's Last trip card with distance, places heard and a map of the path with announced places | Done | [05_trip_trace.md](../learning/09_map/05_trip_trace.md) |
| 9.6 | End-to-end test: map renders markers for the downloaded pack, tiles stored, map still renders offline; docs recheck | Done | [06_map_e2e.md](../learning/09_map/06_map_e2e.md) |

## 10_accounts_billing (PLAN Phase 7)

Branch `10_accounts_billing`. Goal: sign up before the first download, 10 free days, then ₹50 a month through Razorpay, with an offline entitlement token so the guide never phones home on the highway. Every external key is a PENDING item with a stub, so the whole flow runs locally in test mode.

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 10.1 | Server tables for users, auth and subscriptions (Drizzle migration), auth library wired to the database with sessions as JWT cookies, dev sign-in that needs no external key | Done | [01_users_and_auth.md](../learning/10_accounts_billing/01_users_and_auth.md) |
| 10.2 | Login screen: Google button (hidden until keys exist) and email magic link (console-printed in dev, Resend when keyed), redirect back to where the user was | Done | [02_login_screen.md](../learning/10_accounts_billing/02_login_screen.md) |
| 10.3 | Subscription model and entitlement: trial from sign-up, status machine (trial, active, past_due, locked, 3-day grace), `/api/entitlement` JWT signed with a server key, phone-side store and offline check with the public key | Done | [03_entitlement.md](../learning/10_accounts_billing/03_entitlement.md) |
| 10.4 | Razorpay in test mode: plan and subscription creation, Checkout on the Account screen, webhook route with signature check and idempotent event log, status transitions | Done | [04_razorpay.md](../learning/10_accounts_billing/04_razorpay.md) |
| 10.5 | Account and Locked screens, trial banner on Home, gates on Start guide and Download, policy page drafts (Terms, Privacy, Refund) | Done | [05_account_and_gates.md](../learning/10_accounts_billing/05_account_and_gates.md) |
| 10.6 | End-to-end test: sign up by dev link, trial banner, fake Razorpay webhook activates, lock after expiry, offline token check; docs recheck | Done | [06_billing_e2e.md](../learning/10_accounts_billing/06_billing_e2e.md) |

## 11_llm_polish_languages (PLAN Phase 8)

Branch `11_llm_polish_languages`. Goal: narration that reads like a guide wrote it, in English, Hindi and Marathi, produced once per place at build time and cheap; and the phone picking a voice per language. The three follow-ups parked here (Wikipedia pacing, mid-number teasers, website fallback) are sub-tasks 11.1 and 11.2.

| # | Sub-task | Status | Learning doc |
|---|----------|--------|--------------|
| 11.1 | Wikipedia through the MediaWiki Action API: intro extract, description, Wikidata id, images, coordinates and 60-day pageviews for 20 titles per request, with a recorded fixture; long extracts only for places that will be announced; measure the corridor build against the 26 minutes of 6.6 | Done | [01_wikipedia_batches.md](../learning/11_llm_polish_languages/01_wikipedia_batches.md) |
| 11.2 | Template narration fixes: sentence splitter that does not stop at "10. 9", no Wikipedia URL as website, no repeated year; narration quality tests on the real pack | Done | [02_template_fixes.md](../learning/11_llm_polish_languages/02_template_fixes.md) |
| 11.3 | Claude polish: structured output schema (famousFor, teaser, script in en, hi, mr), a stable system prompt, a `narrations` table so each place is polished once, direct mode with an injectable client and unit tests; a tiny live smoke test if credentials exist | Done | [03_claude_polish.md](../learning/11_llm_polish_languages/03_claude_polish.md) |
| 11.4 | Batch job: `npm run pack:polish` submits a Message Batch for a pack, polls, stores narrations, rebuilds the pack's chunks with polished text in en/hi/mr and bumps its version; cost accounting; PENDING row for the key | Done | [04_batch_job.md](../learning/11_llm_polish_languages/04_batch_job.md) |
| 11.5 | Phone: a voice per language (Settings), the guide's language switch picks that voice, "no Hindi text for this place, saying it in English" once per trip, Marathi in the language list | Done | [05_voice_per_language.md](../learning/11_llm_polish_languages/05_voice_per_language.md) |
| 11.6 | Recheck: the corridor build now takes 795 s (was 1 672), with the 95 per-title extracts as the remaining bottleneck (cut them to the top places to get under 300 s); regenerate the pack fixture with the template fixes, Settings voice picker in the browser, an e2e check of the language switch, architecture and flow docs | Todo | [06_recheck.md](../learning/11_llm_polish_languages/06_recheck.md) |

## 12_polish_launch (PLAN Phase 9)

**Launch blocker, from 7.5 / 8.6 / 9.6 (offline navigation bounce).** Offline, after a page has loaded from the worker, the next navigation is sometimes undone: the new document loads (served by the worker), then a second document load of the *previous* URL replaces it (same history entry, "typed" transition, no script navigation visible to the Navigation API). It hits taps as well as address-bar loads: tapping "Start guide" offline makes Next fall back to a full-page load (its RSC fetch fails) and that load is bounced back to Home almost every time; address-bar loads bounce only when started within ~1 s of the previous offline load. Ruled out by experiment in 9.6: `experimental.useOffline` (removed; its connectivity probe sends HEAD to the current page and treats both a worker-served answer and a 200 ms timeout as "online", so it can never work behind a worker), Serwist `navigationPreload`, Serwist `cacheOnNavigation`, Serwist `reloadOnOnline` (no `online` event fires). Not yet ruled out: Next's client router restoring state from `history.state` on the new document and running `navigate()` → `completeHardNavigation` → `location.replace(previousUrl)` (`app-router-state.js`, `app-router.js` render branch). `scripts/offline-probe.mjs` reproduces it in ~2 minutes. Candidate fixes to try first: serve RSC payloads for every precached page from the worker (so Next's soft navigation never needs the network offline), or make offline navigation between tabs plain `<a>` loads. Until fixed, the e2e tests reach offline pages through `gotoOffline` (retry on bounce) and the PWA test accepts either screen.

**Also from 9.6: never-visited place pages offline.** `/place/[id]` is dynamic; offline, an id not visited before gets the offline screen (or, with a worker fallback to the shell, an endless skeleton, because Next still fetches `/place/<id>?_rsc=` for the route). Visited pages work from the `pages` runtime cache. Options: cache each downloaded place's RSC payload at download time (284 small requests per pack), or make detail a static `/place?id=` route whose shell is precached once.

Note from 8.4: the demo pack (`s:` ids) and a real pack (`wd:` ids) can hold the same place twice, so the cluster picker lists it twice when both are loaded; decide whether to dedupe across packs by name and distance, or just remove the demo pack when a real one covers it.

Headline: trips history, settings, attribution, Playwright offline suite, deploy. Split when started.
