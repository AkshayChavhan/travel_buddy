// The pack pipeline: a request in, Place rows and a manifest out, with every
// network call behind an injectable fetch so the whole thing is testable
// offline. Order: OSM → Wikidata box → entities + labels → Wikipedia → merge.

import { createHash } from "node:crypto";
import type { PackManifest } from "@/lib/domain/pack";
import type { Place } from "@/lib/domain/place";
import type { Db } from "../db";
import { failPack, findPackByRequestKey, finishPack, startPack, toManifest } from "../db/packs-repo";
import { fetchOverpass, parseOverpass, type Bbox, type FetchLike, type RawOsmPlace } from "../sources/overpass";
import { PLACE_CLASSES, fetchEntities, fetchLabels, fetchWikidataBox, type WdBoxItem } from "../sources/wikidata";
import { fetchExtract, fetchPages, type WpSummary } from "../sources/wikipedia";
import { buildPlaces, type MergeInput } from "./merge";
import { corridorBbox, fetchRoute, simplifyRoute, withinCorridor, type LngLat } from "./corridor";

export const PACK_FORMAT_VERSION = "1";
const MAX_TILE_DEG = 0.5; // Overpass/Wikidata are asked per tile this big at most
const MAX_AREA_DEG2 = 9; // ~3° × 3°: a large state; bigger requests are refused
const CONCURRENCY = 2; // Wikimedia answers 429 to anonymous bursts; two workers plus retries stay under the limit
const EXTRACT_MIN_SITELINKS = 3; // only places this notable get the long article body
const REUSE_DAYS = 30;

export type RegionRequest = { type: "region"; name: string; bbox: [number, number, number, number]; languages?: string[] };
export type CorridorRequest = { type: "corridor"; name?: string; from: LngLat; to: LngLat; bufferKm?: number; languages?: string[] };
export type CityRequest = { type: "city"; name: string; center: LngLat; radiusKm?: number; languages?: string[] };
export type PackRequest = RegionRequest | CorridorRequest | CityRequest;

export type BuildDeps = {
  db: Db;
  fetch?: FetchLike;
  onProgress?: (stage: string, detail?: string) => void;
  now?: () => Date;
  force?: boolean; // rebuild even if a fresh pack for the same request exists
};

export type BuildResult = { manifest: PackManifest; places: Place[]; reused: boolean };

export function requestKey(req: PackRequest): string {
  const norm = JSON.stringify({ ...req, languages: [...(req.languages ?? ["en"])].sort() }, Object.keys(req).sort());
  return createHash("sha1").update(norm).digest("hex").slice(0, 16);
}

export async function buildPack(req: PackRequest, deps: BuildDeps): Promise<BuildResult> {
  const key = requestKey(req);
  const id = `${req.type}:${key}`;
  const now = deps.now ?? (() => new Date());
  const progress = deps.onProgress ?? (() => {});
  const languages = req.languages ?? ["en"];

  const existing = await findPackByRequestKey(deps.db, key);
  if (!deps.force && existing?.status === "ready" && existing.builtAt && now().getTime() - existing.builtAt.getTime() < REUSE_DAYS * 86_400_000) {
    progress("reuse", existing.id);
    const { getChunk } = await import("../db/packs-repo");
    const places: Place[] = [];
    for (let n = 0; n < existing.chunkCount; n++) places.push(...((await getChunk(deps.db, existing.id, n)) ?? []));
    return { manifest: toManifest(existing), places, reused: true };
  }

  // Resolve the search area.
  let area: Bbox;
  let route: LngLat[] | undefined;
  let bufferKm = 0;
  let name: string;
  if (req.type === "region") {
    const [w, s, e, n] = req.bbox;
    area = { west: w, south: s, east: e, north: n };
    name = req.name;
  } else if (req.type === "corridor") {
    progress("route");
    const r = await fetchRoute(req.from, req.to, { fetch: deps.fetch });
    bufferKm = req.bufferKm ?? 15;
    route = simplifyRoute(r.coordinates);
    area = corridorBbox(r.coordinates, bufferKm);
    name = req.name ?? `Route ${Math.round(r.distanceM / 1000)} km`;
  } else {
    const rKm = req.radiusKm ?? 5;
    const dLat = rKm / 111;
    const dLng = rKm / (111 * Math.cos((req.center[1] * Math.PI) / 180));
    area = { west: req.center[0] - dLng, south: req.center[1] - dLat, east: req.center[0] + dLng, north: req.center[1] + dLat };
    name = req.name;
  }
  if ((area.east - area.west) * (area.north - area.south) > MAX_AREA_DEG2) throw new Error("Area too large: split it into smaller regions");

  await startPack(deps.db, {
    id, requestKey: key, type: req.type, name, bbox: [area.west, area.south, area.east, area.north], route, languages, version: PACK_FORMAT_VERSION,
  });

  try {
    const places = await collect(area, languages, deps, progress);
    const kept = (route ? withinCorridor(places, route, bufferKm) : places).map((p) => ({ ...p, packIds: [id] }));
    progress("store", `${kept.length} places`);
    const manifest = await finishPack(deps.db, id, kept);
    return { manifest, places: kept, reused: false };
  } catch (e) {
    await failPack(deps.db, id, e instanceof Error ? e.message : String(e));
    throw e;
  }
}

/** Fetch every source for the area (tiled) and merge. Exported for the CLI's dry runs. */
export async function collect(area: Bbox, languages: string[], deps: Pick<BuildDeps, "fetch">, progress: (s: string, d?: string) => void): Promise<Place[]> {
  const tiles = tile(area);
  const osm: RawOsmPlace[] = [];
  const wdItems: WdBoxItem[] = [];
  const classCache = new Map<string, string[]>(); // class ids resolved once per build
  for (const [i, t] of tiles.entries()) {
    progress("osm", `tile ${i + 1}/${tiles.length}`);
    osm.push(...parseOverpass(await fetchOverpass(t, { fetch: deps.fetch })));
    progress("wikidata", `tile ${i + 1}/${tiles.length}`);
    wdItems.push(...(await fetchWikidataBox(t, { fetch: deps.fetch, classCache })));
  }
  const osmUnique = dedupeBy(osm, (o) => o.osmId);
  const wdUnique = dedupeBy(wdItems, (w) => w.qid);

  const qids = new Set<string>([...wdUnique.map((w) => w.qid), ...osmUnique.flatMap((o) => (o.wikidata ? [o.wikidata] : []))]);
  progress("entities", `${qids.size} items`);
  const entityList = await fetchEntities([...qids], languages.includes("en") ? languages : ["en", ...languages], { fetch: deps.fetch });
  const entities = Object.fromEntries(entityList.map((e) => [e.qid, e]));

  const refIds = new Set<string>(PLACE_CLASSES.map((c) => c.qid));
  for (const e of entityList) for (const x of [...e.heritage, ...e.style, ...e.religion, ...e.architect, ...e.instanceOf]) refIds.add(x);
  progress("labels", `${refIds.size} ids`);
  const labels = await fetchLabels([...refIds], ["en", ...languages.filter((l) => l !== "en")], { fetch: deps.fetch });

  // Wikipedia per language, where a sitelink exists: lead paragraph, image,
  // description and views for 20 titles per request (topic 11); the long
  // article body per title, only for places notable enough to be announced.
  const summaries: Record<string, WpSummary> = {};
  const views: Record<string, number> = {};
  const extracts: Record<string, string> = {};
  const titlesByLang = new Map<string, Set<string>>();
  const want = (lang: string, title: string) => titlesByLang.set(lang, (titlesByLang.get(lang) ?? new Set()).add(title));
  for (const e of entityList) {
    for (const lang of ["en", ...languages.filter((l) => l !== "en")]) {
      const title = e.sitelinks[`${lang}wiki`];
      if (title) want(lang, title);
    }
  }
  // OSM elements with a wikipedia tag but no Wikidata entity still get a summary.
  for (const o of osmUnique) if (o.wikipedia && !o.wikidata && o.wikipedia.lang === "en") want("en", o.wikipedia.title);

  let pageRequests = 0;
  for (const [lang, set] of titlesByLang) {
    const titles = [...set];
    pageRequests += Math.ceil(titles.length / 20);
    progress("wikipedia", `${lang}: ${titles.length} titles`);
    try {
      for (const [title, page] of await fetchPages(lang, titles, { fetch: deps.fetch })) {
        summaries[`${lang}:${title}`] = page;
        if (lang === "en" && page.monthlyViews !== null) views[`${lang}:${title}`] = page.monthlyViews;
      }
    } catch {
      // A failed batch must not sink the pack; those places get template text from Wikidata alone.
    }
  }

  const extractJobs: Array<() => Promise<void>> = [];
  for (const e of entityList) {
    if (e.sitelinkCount < EXTRACT_MIN_SITELINKS) continue;
    for (const lang of ["en", ...languages.filter((l) => l !== "en")]) {
      const title = e.sitelinks[`${lang}wiki`];
      if (!title || !summaries[`${lang}:${title}`]) continue;
      extractJobs.push(async () => {
        const x = await fetchExtract(lang, title, 6_000, { fetch: deps.fetch });
        if (x) extracts[`${lang}:${title}`] = x;
      });
    }
  }
  progress("wikipedia", `${pageRequests} page requests + ${extractJobs.length} extracts`);
  await runLimited(extractJobs, CONCURRENCY);

  const input: MergeInput = { packId: "pending", osm: osmUnique, wdItems: wdUnique, entities, labels, summaries, views, extracts };
  progress("merge");
  return buildPlaces(input);
}

export function tile(b: Bbox, max = MAX_TILE_DEG): Bbox[] {
  const cols = Math.max(1, Math.ceil((b.east - b.west) / max));
  const rows = Math.max(1, Math.ceil((b.north - b.south) / max));
  const w = (b.east - b.west) / cols;
  const h = (b.north - b.south) / rows;
  const out: Bbox[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    out.push({ west: b.west + c * w, east: b.west + (c + 1) * w, south: b.south + r * h, north: b.south + (r + 1) * h });
  }
  return out;
}

function dedupeBy<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(key(i)) ? false : (seen.add(key(i)), true)));
}

async function runLimited(jobs: Array<() => Promise<void>>, limit: number) {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, jobs.length) }, async () => {
    while (i < jobs.length) {
      const job = jobs[i++];
      try {
        await job();
      } catch {
        // One failed Wikipedia request must not sink the pack; the place simply gets template text.
      }
    }
  });
  await Promise.all(workers);
}
