import type { Place } from "@/lib/domain/place";

// After a pack is downloaded, fetch the first photo of the most important
// places so they are in the service worker's image cache before the trip.
// Images are fetched through the page, which the worker intercepts and caches
// (cache-first, see src/app/sw.ts). Best effort: failures are ignored.

export const WARM_MIN_SCORE = 40;
export const WARM_MAX_IMAGES = 150;

export function imagesToWarm(places: Place[], minScore = WARM_MIN_SCORE, max = WARM_MAX_IMAGES): string[] {
  return places
    .filter((p) => p.score >= minScore && p.images.length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((p) => p.images[0]);
}

export type WarmResult = { requested: number; ok: number };

export async function warmImages(urls: string[], opts: { fetch?: (u: string, i?: RequestInit) => Promise<Response>; concurrency?: number; signal?: AbortSignal } = {}): Promise<WarmResult> {
  const fetchFn = opts.fetch ?? fetch;
  const limit = opts.concurrency ?? 3;
  let i = 0;
  let ok = 0;
  const workers = Array.from({ length: Math.min(limit, urls.length) }, async () => {
    while (i < urls.length && !opts.signal?.aborted) {
      const url = urls[i++];
      try {
        // "no-cors" lets the worker store opaque responses from the CDN even
        // without CORS headers; the <img> tag can still display them.
        const res = await fetchFn(url, { mode: "no-cors", signal: opts.signal });
        if (res.ok || res.type === "opaque") ok++;
      } catch {
        // offline or blocked: the photo will load later when online
      }
    }
  });
  await Promise.all(workers);
  return { requested: urls.length, ok };
}
