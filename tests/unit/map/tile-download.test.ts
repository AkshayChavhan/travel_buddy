import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { downloadPackTiles, tileCountForPack } from "@/lib/map/tile-download";
import { tilesForPack, tileKey } from "@/lib/map/tiles";

// A corridor-sized bbox (the demo drive): z0..14 per the maths in 9.1.
// The count is computed, never typed: 268 the day this was written.
const pack = { id: "corridor:test", bbox: [73.35, 18.6, 73.65, 18.85] as [number, number, number, number] };

function fakeServer(opts: { empty?: (key: string) => boolean; failOnce?: Set<string>; alwaysFail?: Set<string> } = {}) {
  const hits = new Map<string, number>();
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
    if (url.endsWith("/planet")) return new Response(JSON.stringify({ tiles: ["https://t.example/{z}/{x}/{y}.pbf"] }));
    const key = url.replace("https://t.example/", "").replace(".pbf", "");
    hits.set(key, (hits.get(key) ?? 0) + 1);
    if (opts.alwaysFail?.has(key)) return new Response(null, { status: 500 });
    if (opts.failOnce?.has(key) && hits.get(key) === 1) throw new TypeError("network");
    if (opts.empty?.(key)) return new Response(null, { status: 204 });
    return new Response(new Uint8Array(100), { status: 200 });
  }) as unknown as typeof fetch;
  return { fetchFn, hits };
}

describe("downloadPackTiles", () => {
  let db: TravelBuddyDB;
  beforeEach(async () => {
    db = new TravelBuddyDB(`tdl-${Math.random()}`);
    await db.packs.put({ ...pack, type: "corridor", name: "t", placeCount: 0, chunkCount: 0, sizeBytes: 0, version: "1", builtAt: "", languages: [], status: "ready", chunksDone: 0 });
  });
  afterEach(() => db.delete());

  it("stores every non-empty tile once, skips empty ones, and records progress on the pack row", async () => {
    const total = tileCountForPack(pack);
    expect(total).toBeGreaterThan(200);
    const { fetchFn, hits } = fakeServer({ empty: (k) => k.startsWith("14/") && k.endsWith("1") });
    const p = await downloadPackTiles(db, pack, { fetch: fetchFn });
    expect(p).toMatchObject({ total, done: total });
    expect(hits.size).toBe(total);
    const stored = await db.tiles.count();
    expect(stored).toBeLessThan(total);
    expect(stored).toBeGreaterThan(total * 0.8);
    expect(p.bytes).toBe(stored * 100);
    expect(await db.packs.get(pack.id)).toMatchObject({ tilesTotal: total, tilesDone: total, tilesBytes: stored * 100 });
  });

  it("resumes: a second run fetches only what is missing", async () => {
    // Abort after a fixed number of fetches, not after a timer: under CPU load
    // a timer could fire before the first tile is stored.
    const first = fakeServer();
    const ac = new AbortController();
    const counting = (async (input: string | URL | Request, init?: RequestInit) => {
      const res = await first.fetchFn(input, init);
      if (first.hits.size >= 20) ac.abort();
      return res;
    }) as unknown as typeof fetch;
    await downloadPackTiles(db, pack, { fetch: counting, signal: ac.signal, concurrency: 2 }).catch(() => {});
    const total = tileCountForPack(pack);
    const had = await db.tiles.count();
    expect(had).toBeGreaterThan(0);
    expect(had).toBeLessThan(total);

    const second = fakeServer();
    const p = await downloadPackTiles(db, pack, { fetch: second.fetchFn });
    expect(p.done).toBe(total);
    expect(second.hits.size).toBe(total - had);
    expect(await db.tiles.count()).toBe(total);
  });

  it("retries a flaky tile once and skips a dead one without failing the pack", async () => {
    const flaky = tileKey(tilesForPack(pack.bbox)[3]);
    const dead = tileKey(tilesForPack(pack.bbox)[4]);
    const { fetchFn, hits } = fakeServer({ failOnce: new Set([flaky]), alwaysFail: new Set([dead]) });
    const p = await downloadPackTiles(db, pack, { fetch: fetchFn });
    expect(p.done).toBe(tileCountForPack(pack));
    expect(hits.get(flaky)).toBe(2);
    expect(hits.get(dead)).toBe(2);
    expect(await db.tiles.get(flaky)).toBeDefined();
    expect(await db.tiles.get(dead)).toBeUndefined();
  });

  it("fails clearly when the tile source gives no template", async () => {
    const fetchFn = (async () => new Response(null, { status: 503 })) as unknown as typeof fetch;
    await expect(downloadPackTiles(db, pack, { fetch: fetchFn })).rejects.toThrow(/unavailable/);
  });
});
