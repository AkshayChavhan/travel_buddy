// @ts-check
// Serwist "configurator" mode: the service worker is built by `serwist build`
// (its own esbuild step) instead of by the Next.js bundler. That is what works
// with Turbopack, Next 16's default bundler. See learning/03_app_scaffold/03_pwa_manifest_and_service_worker.md
import { spawnSync } from "node:child_process";
import { serwist } from "@serwist/next/config";

// The offline page must be re-fetched when the app changes, so its precache
// revision is the git commit (or a random id when git is unavailable).
const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

export default serwist({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
});
