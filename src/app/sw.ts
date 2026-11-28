/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { CacheableResponsePlugin, CacheFirst, ExpirationPlugin, Serwist } from "serwist";

// `serwist build` replaces self.__SW_MANIFEST with the list of files to
// precache (the app shell: JS, CSS, prerendered pages, icons).
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Take over immediately on update so a traveller never runs a stale shell
  // next to fresh data. The UI will show an "updated" toast in a later topic.
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  // Place photos come from Wikimedia (thumbnails via upload.wikimedia.org or
  // commons Special:FilePath). Cache-first for 60 days, at most 2 000 files:
  // once seen, a photo shows offline. Place data itself lives in IndexedDB.
  // Then the Next.js-aware defaults: static assets cache-first, pages and
  // RSC payloads network-first with cache fallback.
  runtimeCaching: [
    {
      matcher: ({ url }) => url.hostname === "upload.wikimedia.org" || (url.hostname === "commons.wikimedia.org" && url.pathname.includes("Special:FilePath")),
      handler: new CacheFirst({
        cacheName: "wikimedia-images",
        plugins: [new CacheableResponsePlugin({ statuses: [0, 200] }), new ExpirationPlugin({ maxEntries: 2_000, maxAgeSeconds: 60 * 24 * 60 * 60, maxAgeFrom: "last-used" })],
      }),
    },
    // Map style, sprites and glyphs from the tile host (topic 09): shared by
    // every pack, rarely change, needed offline. Tiles are not cached here;
    // they live in IndexedDB with their pack.
    {
      matcher: ({ url, sameOrigin }) => !sameOrigin && /\/(styles|sprites|fonts)\//.test(url.pathname),
      handler: new CacheFirst({
        cacheName: "map-assets",
        plugins: [new CacheableResponsePlugin({ statuses: [0, 200] }), new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 })],
      }),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
