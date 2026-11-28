import { and, desc, eq } from "drizzle-orm";
import type { PackManifest } from "@/lib/domain/pack";
import type { Place } from "@/lib/domain/place";
import type { Db } from "./index";
import { packChunks, packs, type PackRow } from "./schema";

// All reads and writes for packs live here so the pipeline and the API
// routes never write SQL themselves.

export const CHUNK_SIZE = 500;

export function toManifest(row: PackRow): PackManifest {
  return {
    id: row.id,
    type: row.type as PackManifest["type"],
    name: row.name,
    bbox: row.bbox,
    placeCount: row.placeCount,
    chunkCount: row.chunkCount,
    sizeBytes: row.sizeBytes,
    version: row.version,
    builtAt: (row.builtAt ?? row.createdAt).toISOString(),
    languages: row.languages,
  };
}

export async function findPackByRequestKey(db: Db, requestKey: string): Promise<PackRow | undefined> {
  const rows = await db.select().from(packs).where(eq(packs.requestKey, requestKey)).limit(1);
  return rows[0];
}

export async function getPack(db: Db, id: string): Promise<PackRow | undefined> {
  const rows = await db.select().from(packs).where(eq(packs.id, id)).limit(1);
  return rows[0];
}

export async function getChunk(db: Db, id: string, n: number): Promise<Place[] | undefined> {
  const rows = await db.select().from(packChunks).where(and(eq(packChunks.packId, id), eq(packChunks.n, n))).limit(1);
  return rows[0]?.places;
}

export async function listPacks(db: Db, limit = 50): Promise<PackRow[]> {
  return db.select().from(packs).orderBy(desc(packs.createdAt)).limit(limit);
}

export type NewPack = {
  id: string;
  requestKey: string;
  type: "region" | "corridor" | "city";
  name: string;
  bbox: [number, number, number, number];
  route?: Array<[number, number]>;
  languages: string[];
  version: string;
};

/** Marks a pack as building (or resets a failed one) so a second request can see it is in progress. */
export async function startPack(db: Db, p: NewPack): Promise<void> {
  await db
    .insert(packs)
    .values({ ...p, status: "building", placeCount: 0, chunkCount: 0, sizeBytes: 0, error: null, builtAt: null })
    .onConflictDoUpdate({ target: packs.id, set: { status: "building", error: null, name: p.name, version: p.version } });
}

/** Replaces the pack's chunks and marks it ready. */
export async function finishPack(db: Db, id: string, places: Place[]): Promise<PackManifest> {
  const chunks: Place[][] = [];
  for (let i = 0; i < places.length; i += CHUNK_SIZE) chunks.push(places.slice(i, i + CHUNK_SIZE));
  const sizeBytes = chunks.reduce((s, c) => s + JSON.stringify(c).length, 0);
  await db.transaction(async (tx) => {
    await tx.delete(packChunks).where(eq(packChunks.packId, id));
    if (chunks.length) await tx.insert(packChunks).values(chunks.map((c, n) => ({ packId: id, n, places: c })));
    await tx.update(packs).set({ status: "ready", placeCount: places.length, chunkCount: chunks.length, sizeBytes, builtAt: new Date(), error: null }).where(eq(packs.id, id));
  });
  return toManifest((await getPack(db, id))!);
}

export async function failPack(db: Db, id: string, error: string): Promise<void> {
  await db.update(packs).set({ status: "error", error }).where(eq(packs.id, id));
}
