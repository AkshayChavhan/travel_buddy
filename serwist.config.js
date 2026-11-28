// @ts-check
// Serwist "configurator" mode: the service worker is built by `serwist build`
// (its own esbuild step) instead of by the Next.js bundler. That is what works
// with Turbopack, Next 16's default bundler. See learning/03_app_scaffold/03_pwa_manifest_and_service_worker.md
import { serwist } from "@serwist/next/config";

export default serwist({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  // Next 16 writes these per-build manifests to .next/static/<id>/ but never
  // serves them (404), so precaching them made the worker fail to install.
  globIgnores: [".next/static/*/_buildManifest.js", ".next/static/*/_ssgManifest.js", ".next/static/*/_clientMiddlewareManifest.js"],
  // Prerendered routes, including /~offline, are precached automatically
  // (precachePrerendered defaults to true). Listing /~offline again under
  // additionalPrecacheEntries produced two entries with different revisions
  // and the worker refused to install ("add-to-cache-list-conflicting-entries").
});
