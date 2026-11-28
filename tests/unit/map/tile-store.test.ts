import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { getTile, putTile, removePackTiles, tileKeysForPack, tileStats } from "@/lib/map/tile-store";
import { getTileTemplate, handleTileRequest } from "@/lib/map/protocol";

const bytes = (n: number) => new Uint8Array(Array.from({ length: n }, (_, i) => i % 256));

describe("tile store", () => {
  let db: TravelBuddyDB;
  beforeEach(() => {
    db = new TravelBuddyDB(`tiles-${Math.random()}`);
  });
  afterEach(() => db.delete());

  it("shares a tile between packs and deletes it with the last one", async () => {
    await putTile(db, "10/720/457", "a", bytes(10));
    await putTile(db, "10/720/457", "b", bytes(10));
    await putTile(db, "11/1440/914", "a", bytes(20));
    expect((await getTile(db, "10/720/457"))?.packIds).toEqual(["a", "b"]);
    expect(await tileKeysForPack(db, "a")).toEqual(new Set(["10/720/457", "11/1440/914"]));
    expect(await tileStats(db, "a")).toEqual({ count: 2, bytes: 30 });

    await removePackTiles(db, "a");
    expect(await getTile(db, "11/1440/914")).toBeUndefined();
    expect((await getTile(db, "10/720/457"))?.packIds).toEqual(["b"]);
    await removePackTiles(db, "b");
    expect(await db.tiles.count()).toBe(0);
  });
});

describe("tb:// protocol", () => {
  let db: TravelBuddyDB;
  const calls: string[] = [];
  const tilejson = { tiles: ["https://tiles.example/p/{z}/{x}/{y}.pbf"] };
  const fetchFn = (async (url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    if (u.endsWith("/planet")) return new Response(JSON.stringify(tilejson), { status: 200 });
    if (u.includes("/14/")) return new Response(bytes(7), { status: 200 });
    if (u.includes("/13/")) return new Response(null, { status: 204 });
    throw new TypeError("Failed to fetch"); // offline
  }) as unknown as typeof fetch;

  beforeEach(() => {
    db = new TravelBuddyDB(`proto-${Math.random()}`);
    calls.length = 0;
  });
  afterEach(() => db.delete());

  it("serves a stored tile without touching the network", async () => {
    await putTile(db, "10/720/457", "a", bytes(5));
    const r = await handleTileRequest(db, "tb://tiles/10/720/457", undefined, fetchFn);
    expect(new Uint8Array(r.data)).toEqual(bytes(5));
    expect(calls).toEqual([]);
  });

  it("fetches a missing tile through the TileJSON template, remembering the template", async () => {
    const r = await handleTileRequest(db, "tb://tiles/14/11535/7315", undefined, fetchFn);
    expect(r.data.byteLength).toBe(7);
    expect(calls).toEqual(["https://tiles.openfreemap.org/planet", "https://tiles.example/p/14/11535/7315.pbf"]);
    expect(await getTileTemplate(db, fetchFn)).toBe(tilejson.tiles[0]);
    expect(calls.length).toBe(2); // template came from kv the second time
  });

  it("returns an empty tile for 204 and when offline", async () => {
    expect((await handleTileRequest(db, "tb://tiles/13/5767/3657", undefined, fetchFn)).data.byteLength).toBe(0);
    expect((await handleTileRequest(db, "tb://tiles/12/2883/1828", undefined, fetchFn)).data.byteLength).toBe(0);
  });

  it("rejects a malformed url", async () => {
    await expect(handleTileRequest(db, "tb://tiles/x", undefined, fetchFn)).rejects.toThrow(/Bad tile URL/);
  });
});
