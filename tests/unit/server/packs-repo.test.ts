import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db";
import { failPack, findPackByRequestKey, finishPack, getChunk, getPack, listPacks, startPack } from "@/server/db/packs-repo";
import { samplePlaces } from "@/lib/demo/sample-pack";

describe("packs repository on an in-memory Postgres", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    db = await createTestDb();
  }, 30_000);
  afterAll(async () => {
    await db.$client.close();
  });

  const base = { id: "region:test", requestKey: "k1", type: "region" as const, name: "Test", bbox: [73, 18, 74, 19] as [number, number, number, number], languages: ["en"], version: "1" };

  it("starts a pack as building, finishes it with chunks, and serves them", async () => {
    await startPack(db, base);
    expect((await getPack(db, "region:test"))?.status).toBe("building");
    const many = Array.from({ length: 1_201 }, (_, i) => ({ ...samplePlaces[i % samplePlaces.length], id: `p${i}` }));
    const manifest = await finishPack(db, "region:test", many);
    expect(manifest).toMatchObject({ id: "region:test", placeCount: 1_201, chunkCount: 3, type: "region" });
    expect(manifest.sizeBytes).toBeGreaterThan(100_000);
    expect((await getChunk(db, "region:test", 0))?.length).toBe(500);
    expect((await getChunk(db, "region:test", 2))?.length).toBe(201);
    expect(await getChunk(db, "region:test", 3)).toBeUndefined();
  });

  it("finds by request key and lists newest first", async () => {
    expect((await findPackByRequestKey(db, "k1"))?.id).toBe("region:test");
    await startPack(db, { ...base, id: "corridor:x", requestKey: "k2", type: "corridor" });
    const list = await listPacks(db);
    expect(list.map((p) => p.id)).toEqual(["corridor:x", "region:test"]);
  });

  it("restarting a pack resets its error, and failing records it", async () => {
    await failPack(db, "corridor:x", "boom");
    expect((await getPack(db, "corridor:x"))?.error).toBe("boom");
    await startPack(db, { ...base, id: "corridor:x", requestKey: "k2", type: "corridor" });
    expect((await getPack(db, "corridor:x"))).toMatchObject({ status: "building", error: null });
  });
});
