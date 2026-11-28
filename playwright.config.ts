import { defineConfig, devices } from "@playwright/test";

// End-to-end checks against the production build. `npm run build` first; the
// config starts `next start` itself and reuses one already running on :3000.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  retries: 0,
  workers: 1, // tests toggle the network and share one server; one at a time keeps them honest
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "mobile-chromium", use: { ...devices["Pixel 7"] } }],
  webServer: {
    // Seed the local database with the recorded pack so the Popular tab and
    // the offline test have something real to download without a build.
    // A fresh database of its own every run: the tests create their users and
    // subscriptions, and a developer's local data must not be touched.
    command: "rm -rf .data/pglite-e2e && npm run seed:fixture && npm run start",
    // Dev links: magic links are served by /api/dev/magic-link and the Account
    // screen shows billing test controls (topic 10). Never set in production.
    // `next start` is production, where Auth.js refuses to run without a secret.
    env: { AUTH_DEV_LINKS: "1", PGLITE_DATA_DIR: ".data/pglite-e2e", AUTH_SECRET: "playwright-only-secret-not-for-production" },
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
