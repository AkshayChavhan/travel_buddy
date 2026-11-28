/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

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
  // Next.js-aware runtime rules: static assets cache-first, pages and RSC
  // payloads network-first with cache fallback. Place data lives in
  // IndexedDB, not here; Wikimedia image caching is added in topic 07.
  runtimeCaching: defaultCache,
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
