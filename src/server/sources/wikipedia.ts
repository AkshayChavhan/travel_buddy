// Wikipedia: the words. Summary (first paragraph + thumbnail) for every place,
// the full plain-text extract for the longer narration, and monthly pageviews
// as a popularity signal for scoring (PLAN 4.3).

import type { FetchLike } from "./overpass";

export type WpOptions = { fetch?: FetchLike; userAgent?: string; now?: () => Date; sleep?: (ms: number) => Promise<void> };
const UA = "travel-buddy-pack-builder/0.1";

/**
 * Wikimedia rate-limits anonymous clients (HTTP 429) when requests arrive in
 * bursts. Every call goes through here: on 429 or 5xx wait (Retry-After if
 * given, else 2 s, 4 s, 8 s) and try again, up to four times.
 */
async function wmFetch(url: string, opts: WpOptions, accept = "application/json"): Promise<Response> {
  const fetchFn = opts.fetch ?? fetch;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  let res: Response | undefined;
  for (let i = 0; i < 4; i++) {
    res = await fetchFn(url, { headers: { "User-Agent": opts.userAgent ?? UA, Accept: accept } });
    if (res.status !== 429 && res.status < 500) return res;
    const retryAfter = Number(res.headers.get("Retry-After"));
    await sleep(retryAfter > 0 ? retryAfter * 1000 : 2_000 * 2 ** i);
  }
  return res!;
}

export type WpSummary = {
  lang: string;
  title: string;
  pageId: number;
  wikibaseItem?: string;
  description?: string; // "Ancient Buddhist caves in India"
  extract: string; // first paragraph, plain text
  thumbnail?: string; // ~320 px wide
  originalImage?: string;
  coordinates?: { lat: number; lng: number };
  url: string;
};

const encodeTitle = (t: string) => encodeURIComponent(t.replace(/ /g, "_"));
// The REST API appends tracking parameters to image URLs; strip them so the
// phone caches one stable URL per image.
const cleanUrl = (u?: string) => u?.split("?")[0];

export async function fetchSummary(lang: string, title: string, opts: WpOptions = {}): Promise<WpSummary | null> {
  const res = await wmFetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeTitle(title)}`, opts);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Wikipedia summary ${lang}:${title} → HTTP ${res.status}`);
  return parseSummary(lang, (await res.json()) as RawSummary);
}

type RawSummary = {
  title: string;
  pageid: number;
  wikibase_item?: string;
  description?: string;
  extract?: string;
  thumbnail?: { source: string };
  originalimage?: { source: string };
  coordinates?: { lat: number; lon: number };
  content_urls?: { desktop?: { page?: string } };
  type?: string;
};

export function parseSummary(lang: string, r: RawSummary): WpSummary | null {
  if (r.type === "disambiguation" || !r.extract) return null;
  return {
    lang,
    title: r.title,
    pageId: r.pageid,
    wikibaseItem: r.wikibase_item,
    description: r.description,
    extract: r.extract.trim(),
    thumbnail: cleanUrl(r.thumbnail?.source),
    originalImage: cleanUrl(r.originalimage?.source),
    coordinates: r.coordinates ? { lat: r.coordinates.lat, lng: r.coordinates.lon } : undefined,
    url: r.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeTitle(r.title)}`,
  };
}

/** Average monthly views over the last `months` complete months (the current month is partial and skipped). */
export async function fetchMonthlyViews(lang: string, title: string, months = 3, opts: WpOptions = {}): Promise<number | null> {
  const now = (opts.now ?? (() => new Date()))();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)); // first day of this month
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - months, 1));
  const fmt = (d: Date) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}0100`;
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${encodeTitle(title)}/monthly/${fmt(start)}/${fmt(end)}`;
  const res = await wmFetch(url, opts);
  if (res.status === 404) return null; // no data (new or obscure article)
  if (!res.ok) throw new Error(`Pageviews ${lang}:${title} → HTTP ${res.status}`);
  const data = (await res.json()) as { items?: Array<{ timestamp: string; views: number }> };
  const complete = (data.items ?? []).filter((i) => i.timestamp < fmt(end));
  if (complete.length === 0) return null;
  return Math.round(complete.reduce((s, i) => s + i.views, 0) / complete.length);
}

/** Plain-text article body, trimmed to `maxChars`, for the long narration (used by the template and the LLM step). */
export async function fetchExtract(lang: string, title: string, maxChars = 6_000, opts: WpOptions = {}): Promise<string | null> {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=plain&titles=${encodeTitle(title)}&format=json&formatversion=2`;
  const res = await wmFetch(url, opts);
  if (!res.ok) throw new Error(`Wikipedia extract ${lang}:${title} → HTTP ${res.status}`);
  const data = (await res.json()) as { query?: { pages?: Array<{ extract?: string; missing?: boolean }> } };
  const page = data.query?.pages?.[0];
  if (!page || page.missing || !page.extract) return null;
  return cutAtSentence(page.extract.replace(/\n{2,}/g, "\n").trim(), maxChars);
}

/** Cut text at the last sentence end before `max`, so no narration ends mid-sentence. */
export function cutAtSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf(".\n"), head.lastIndexOf("।"));
  return (end >= max * 0.5 ? head.slice(0, end + 1) : head).trim();
}
