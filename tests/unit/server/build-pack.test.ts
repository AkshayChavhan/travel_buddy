import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/server/db";
import { buildPack, requestKey, tile } from "@/server/pipeline/build-pack";
import { corridorBbox, simplifyRoute, withinCorridor } from "@/server/pipeline/corridor";

const read = (d: string, f: string) => readFileSync(new URL(`../../fixtures/${d}/${f}`, import.meta.url), "utf8");
const json = (s: string) => new Response(s, { status: 200, headers: { "Content-Type": "application/json" } });

// A fake internet: routes each URL to the recorded fixture for that service.
function fakeFetch() {
  const log: string[] = [];
  const fetchFn = vi.fn(async (url: string) => {
    log.push(url);
    if (url.includes("overpass")) return json(read("overpass", "lonavala.json"));
    if (url.includes("query.wikidata.org") && decodeURIComponent(url).includes("VALUES ?cls")) {
      const ids = ["Q1785071", "Q57821", "Q35509", "Q1370598", "Q34038", "Q12323", "Q131681", "Q23397", "Q133056", "Q2393184"];
      return json(JSON.stringify({ results: { bindings: ids.map((q) => ({ cls: { value: `http://www.wikidata.org/entity/${q}` }, w: { value: `http://www.wikidata.org/entity/${q}` } })) } }));
    }
    if (url.includes("query.wikidata.org")) return json(read("wikidata", "box-lonavala.json"));
    if (url.includes("wbgetentities") && url.includes("props=labels&")) return json(read("wikidata", "labels.json"));
    if (url.includes("wbgetentities")) return json(read("wikidata", "entities-karla-bhaja.json"));
    if (url.includes("/page/summary/Karla_Caves")) return json(read("wikipedia", "summary-karla.json"));
    if (url.includes("/page/summary/")) return new Response("", { status: 404 });
    if (url.includes("pageviews/per-article/en.wikipedia") && url.includes("Karla_Caves")) return json(read("wikipedia", "views-karla.json"));
    if (url.includes("pageviews")) return new Response("", { status: 404 });
    if (url.includes("prop=extracts") && url.includes("Karla_Caves")) return json(read("wikipedia", "extract-karla.json"));
    if (url.includes("prop=extracts")) return json(JSON.stringify({ query: { pages: [{ missing: true }] } }));
    if (url.includes("router.project-osrm.org")) return json(read("osrm", "pune-khandala.json"));
    throw new Error(`unexpected url ${url}`);
  });
  return { fetchFn, log };
}

describe("helpers", () => {
  it("tile splits a big box into ≤0.5° tiles and leaves a small one alone", () => {
    expect(tile({ west: 73, south: 18, east: 73.4, north: 18.3 })).toHaveLength(1);
    expect(tile({ west: 73, south: 18, east: 74.2, north: 18.6 })).toHaveLength(3 * 2);
  });
  it("requestKey is stable across key order and language order", () => {
    const a = requestKey({ type: "region", name: "x", bbox: [1, 2, 3, 4], languages: ["hi", "en"] });
    const b = requestKey({ type: "region", languages: ["en", "hi"], bbox: [1, 2, 3, 4], name: "x" });
    expect(a).toBe(b);
    expect(requestKey({ type: "region", name: "y", bbox: [1, 2, 3, 4] })).not.toBe(a);
  });
  it("corridor geometry: bbox grows by the buffer and the filter keeps near points", () => {
    const route = (JSON.parse(read("osrm", "pune-khandala.json")).routes[0].geometry.coordinates as [number, number][]);
    const b = corridorBbox(route, 10);
    expect(b.west).toBeLessThan(73.38);
    expect(b.east).toBeGreaterThan(73.86);
    const near = { lat: 18.7845, lng: 73.4705 }; // Karla, ~2 km from the expressway
    const far = { lat: 18.3, lng: 73.9 }; // ~25 km south of Pune
    expect(withinCorridor([near, far], route, 10)).toEqual([near]);
    expect(simplifyRoute(route).length).toBeLessThan(route.length);
  });
});

describe("buildPack with a fake internet", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    db = await createTestDb();
  }, 30_000);
  afterAll(async () => db.$client.close());

  it("builds a region pack, stores it, and reuses it on the same request", async () => {
    const { fetchFn, log } = fakeFetch();
    const stages: string[] = [];
    const r = await buildPack({ type: "region", name: "Lonavala", bbox: [73.3, 18.6, 73.65, 18.85], languages: ["en", "hi"] }, { db, fetch: fetchFn, onProgress: (s) => stages.push(s) });
    expect(r.reused).toBe(false);
    expect(r.manifest).toMatchObject({ type: "region", name: "Lonavala", languages: ["en", "hi"], chunkCount: 1 });
    expect(r.manifest.placeCount).toBeGreaterThan(10);
    expect(r.places[0].name).toBe("Karla Caves");
    expect(r.places[0].packIds).toEqual([r.manifest.id]);
    expect(stages).toEqual(expect.arrayContaining(["osm", "wikidata", "entities", "labels", "wikipedia", "merge", "store"]));
    expect(log.some((u) => u.includes("hi.wikipedia.org"))).toBe(true); // Hindi summaries were attempted

    const again = await buildPack({ type: "region", name: "Lonavala", bbox: [73.3, 18.6, 73.65, 18.85], languages: ["hi", "en"] }, { db, fetch: vi.fn() });
    expect(again.reused).toBe(true);
    expect(again.places.length).toBe(r.places.length);
  });

  it("builds a corridor pack along an OSRM route and keeps only places near it", async () => {
    const { fetchFn } = fakeFetch();
    const r = await buildPack({ type: "corridor", from: [73.8567, 18.5204], to: [73.385, 18.755], bufferKm: 5 }, { db, fetch: fetchFn });
    expect(r.manifest.type).toBe("corridor");
    expect(r.manifest.name).toMatch(/^Route \d+ km$/);
    expect(r.places.map((p) => p.name)).toContain("Karla Caves");
    expect(r.places.map((p) => p.name)).not.toContain("Tikona"); // ~12 km off the route
  });

  it("refuses an area that is too large", async () => {
    await expect(buildPack({ type: "region", name: "India", bbox: [68, 8, 97, 37] }, { db, fetch: vi.fn() })).rejects.toThrow(/too large/);
  });
});
