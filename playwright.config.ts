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
    command: "npm run seed:fixture && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
