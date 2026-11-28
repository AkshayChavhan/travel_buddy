import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { DownloadError, downloadPack, fetchManifest, removePack } from "@/lib/download/pack-client";
import type { PackManifest } from "@/lib/domain/pack";
import type { Place } from "@/lib/domain/place";

const fixture = JSON.parse(readFileSync(new URL("../../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { manifest: PackManifest; places: Place[] };
const CHUNK = 100; // smaller chunks than production so the fixture yields several
const manifest: PackManifest = { ...fixture.manifest, chunkCount: Math.ceil(fixture.places.length / CHUNK) };
const chunk = (n: number) => fixture.places.slice(n * CHUNK, (n + 1) * CHUNK);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

// A fake server that can be told to fail a given chunk once.
function fakeServer(failChunkOnce: number | null = null) {
  let failed = false;
  const calls: string[] = [];
  const fetchFn = vi.fn(async (rawUrl: string, init?: RequestInit) => {
    const url = decodeURIComponent(rawUrl); // the client encodes the ":" in pack ids
    calls.push(url);
    if (init?.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    if (url.endsWith(`/api/packs/${manifest.id}`)) return json(manifest);
    const m = /\/chunks\/(\d+)$/.exec(url);
    if (m) {
      const n = Number(m[1]);
      if (failChunkOnce === n && !failed) {
        failed = true;
        return new Response("busy", { status: 503 });
      }
      return n < manifest.chunkCount ? json(chunk(n)) : json({ error: "Not found" }, 404);
    }
    return json({ error: "Not found" }, 404);
  });
  return { fetchFn, calls };
}

describe("pack download client", () => {
  let db: TravelBuddyDB;
  beforeEach(() => {
    db = new TravelBuddyDB(`dl-${Math.random()}`);
  });
  afterEach(() => db.delete());

  it("fetches and validates a manifest", async () => {
    const { fetchFn } = fakeServer();
    const m = await fetchManifest(manifest.id, { fetch: fetchFn });
    expect(m.placeCount).toBe(fixture.places.length);
    const notFound = vi.fn(async () => json({}, 404));
    await expect(fetchManifest("nope", { fetch: notFound })).rejects.toThrow(DownloadError);
    const building = vi.fn(async () => json({ status: "building" }, 409));
    await expect(fetchManifest("x", { fetch: building })).rejects.toMatchObject({ retryable: true });
  });

  it("downloads every chunk into IndexedDB with progress and marks the pack ready", async () => {
    const { fetchFn, calls } = fakeServer();
    const progress: number[] = [];
    const pack = await downloadPack(db, manifest, { fetch: fetchFn, onProgress: (p) => progress.push(p.chunksDone) });
    expect(pack.status).toBe("ready");
    expect(pack.downloadedAt).toBeTruthy();
    expect(await db.places.count()).toBe(fixture.places.length);
    expect(progress).toEqual([0, 1, 2, 3, 3]);
    expect(calls.filter((c) => c.includes("/chunks/"))).toHaveLength(manifest.chunkCount);
    const karla = await db.places.get("wd:Q6372431");
    expect(karla?.packIds).toEqual([manifest.id]);
  });

  it("resumes after a failed chunk instead of starting over", async () => {
    const { fetchFn, calls } = fakeServer(1);
    await expect(downloadPack(db, manifest, { fetch: fetchFn })).rejects.toMatchObject({ retryable: true });
    expect((await db.packs.get(manifest.id))).toMatchObject({ status: "error", chunksDone: 1 });
    expect(await db.places.count()).toBe(CHUNK);
    const pack = await downloadPack(db, manifest, { fetch: fetchFn });
    expect(pack.status).toBe("ready");
    const chunkCalls = calls.filter((c) => c.includes("/chunks/")).map((c) => c.at(-1));
    expect(chunkCalls).toEqual(["0", "1", "1", "2"]); // chunk 0 was not fetched again
  });

  it("pause (abort) keeps what was downloaded and marks the pack paused", async () => {
    const { fetchFn } = fakeServer();
    const ac = new AbortController();
    const p = downloadPack(db, manifest, { fetch: fetchFn, signal: ac.signal, onProgress: (pr) => pr.chunksDone === 1 && ac.abort() });
    await expect(p).rejects.toThrow(/Abort/);
    expect((await db.packs.get(manifest.id))?.status).toBe("paused");
    expect(await db.places.count()).toBe(CHUNK);
  });

  it("a newer version on the server restarts from chunk zero", async () => {
    const { fetchFn } = fakeServer(2);
    await expect(downloadPack(db, manifest, { fetch: fetchFn })).rejects.toThrow();
    const { fetchFn: f2, calls } = fakeServer();
    await downloadPack(db, { ...manifest, version: "2" }, { fetch: f2 });
    expect(calls.filter((c) => c.includes("/chunks/0"))).toHaveLength(1);
  });

  it("shared places keep both pack ids, and removing one pack keeps them", async () => {
    const { fetchFn } = fakeServer();
    await downloadPack(db, manifest, { fetch: fetchFn });
    const other: PackManifest = { ...manifest, id: "corridor:other" };
    const { fetchFn: f2 } = fakeServer();
    await downloadPack(db, other, { fetch: (u, i) => f2(u.replace("corridor:other", manifest.id), i) });
    expect((await db.places.get("wd:Q6372431"))?.packIds.sort()).toEqual([other.id, manifest.id].sort());
    await removePack(db, manifest.id);
    expect(await db.places.count()).toBe(fixture.places.length);
    expect((await db.places.get("wd:Q6372431"))?.packIds).toEqual([other.id]);
    await removePack(db, other.id);
    expect(await db.places.count()).toBe(0);
  });
});
