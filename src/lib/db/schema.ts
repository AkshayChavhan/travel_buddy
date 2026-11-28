import Dexie, { type EntityTable } from "dexie";
import type { Place } from "@/lib/domain/place";
import type { Pack } from "@/lib/domain/pack";

export type Trip = {
  id?: number; // auto-increment
  startedAt: string;
  endedAt?: string;
  distanceKm: number;
  announcedCount: number;
  // Simplified path for the trip map; kept short (one point per ~100 m).
  path: Array<[number, number]>; // [lng, lat]
};

export type AnnouncedLogEntry = {
  id?: number;
  tripId: number;
  placeId: string;
  at: string;
  kind: "announce" | "more" | "repeat" | "skipped";
};

export type SettingRow = { key: string; value: unknown };
export type KvRow = { key: string; value: unknown; updatedAt: string };

// One database, versioned. Add a new `.version(n)` block for every schema
// change and never edit an old one: Dexie upgrades installed phones in order.
export class TravelBuddyDB extends Dexie {
  places!: EntityTable<Place, "id">;
  packs!: EntityTable<Pack, "id">;
  trips!: EntityTable<Trip, "id">;
  announcedLog!: EntityTable<AnnouncedLogEntry, "id">;
  settings!: EntityTable<SettingRow, "key">;
  kv!: EntityTable<KvRow, "key">; // singletons: entitlement token, last position, etc.

  constructor(name = "travel-buddy") {
    super(name);
    this.version(1).stores({
      // Indexed fields only; everything else is stored but not queryable.
      // `geohash` is the spatial index: the engine asks for all places whose
      // geohash starts with one of a handful of prefixes (PLAN 5.2).
      // `*packIds` is a multi-entry index so deleting a pack can find its places.
      places: "id, geohash, category, score, *packIds",
      packs: "id, type, status",
      trips: "++id, startedAt",
      announcedLog: "++id, tripId, placeId, [tripId+placeId]",
      settings: "key",
      kv: "key",
    });
  }
}
