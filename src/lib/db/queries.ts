import type { TravelBuddyDB } from "./schema";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/domain/settings";
import type { Place } from "@/lib/domain/place";

// Small, intention-revealing wrappers around Dexie. Taking `db` as a parameter
// keeps them testable against a throwaway database.

export async function getSettings(db: TravelBuddyDB): Promise<Settings> {
  const rows = await db.settings.toArray();
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  // Defaults fill any key a newer app version introduced after install.
  return { ...DEFAULT_SETTINGS, ...stored } as Settings;
}

export async function setSetting<K extends keyof Settings>(db: TravelBuddyDB, key: K, value: Settings[K]) {
  await db.settings.put({ key, value });
}

// All places whose geohash begins with any of the given cells. Callers compute
// the cells from position and lookahead (topic 04); this stays purely a lookup.
export async function placesInCells(db: TravelBuddyDB, cells: string[]): Promise<Place[]> {
  if (cells.length === 0) return [];
  return db.places.where("geohash").startsWithAnyOf(cells).toArray();
}

export async function upsertPlaces(db: TravelBuddyDB, places: Place[]) {
  await db.places.bulkPut(places);
}

// Removing a pack removes the places only it contributed; shared places stay.
export async function deletePack(db: TravelBuddyDB, packId: string) {
  await db.transaction("rw", db.places, db.packs, async () => {
    const owned = await db.places.where("packIds").equals(packId).toArray();
    const toDelete: string[] = [];
    const toUpdate: Place[] = [];
    for (const p of owned) {
      const rest = p.packIds.filter((id) => id !== packId);
      if (rest.length === 0) toDelete.push(p.id);
      else toUpdate.push({ ...p, packIds: rest });
    }
    await db.places.bulkDelete(toDelete);
    await db.places.bulkPut(toUpdate);
    await db.packs.delete(packId);
  });
}
