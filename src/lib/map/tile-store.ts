import type { TileRow, TravelBuddyDB } from "@/lib/db/schema";

// Tiles live in the same database as places and follow the same rule: a row
// is shared by every pack that needs it and goes away with the last of them.

export async function getTile(db: TravelBuddyDB, key: string): Promise<TileRow | undefined> {
  return db.tiles.get(key);
}

export async function putTile(db: TravelBuddyDB, key: string, packId: string, data: Uint8Array): Promise<void> {
  await db.transaction("rw", db.tiles, async () => {
    const cur = await db.tiles.get(key);
    const packIds = cur ? (cur.packIds.includes(packId) ? cur.packIds : [...cur.packIds, packId]) : [packId];
    await db.tiles.put({ key, packIds, data, bytes: data.byteLength, savedAt: new Date().toISOString() });
  });
}

/** Keys this pack already holds, so a resumed download skips them. */
export async function tileKeysForPack(db: TravelBuddyDB, packId: string): Promise<Set<string>> {
  return new Set((await db.tiles.where("packIds").equals(packId).primaryKeys()) as string[]);
}

export async function removePackTiles(db: TravelBuddyDB, packId: string): Promise<void> {
  await db.transaction("rw", db.tiles, async () => {
    const owned = await db.tiles.where("packIds").equals(packId).toArray();
    const toDelete: string[] = [];
    const toUpdate: TileRow[] = [];
    for (const t of owned) {
      const rest = t.packIds.filter((id) => id !== packId);
      if (rest.length === 0) toDelete.push(t.key);
      else toUpdate.push({ ...t, packIds: rest });
    }
    await db.tiles.bulkDelete(toDelete);
    await db.tiles.bulkPut(toUpdate);
  });
}

export async function tileStats(db: TravelBuddyDB, packId: string): Promise<{ count: number; bytes: number }> {
  let count = 0;
  let bytes = 0;
  await db.tiles.where("packIds").equals(packId).each((t) => {
    count++;
    bytes += t.bytes;
  });
  return { count, bytes };
}
