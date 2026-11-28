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

// A place the user marked. Timestamps rather than booleans: IndexedDB cannot
// index a boolean, and "when" is useful for sorting and later sync.
export type Mark = {
  placeId: string;
  savedAt?: string;
  visitedAt?: string;
  updatedAt: string;
};

// One vector tile, shared by every pack whose area covers it (like places).
export type TileRow = {
  key: string; // "z/x/y"
  packIds: string[];
  data: Uint8Array; // raw .pbf bytes, as the tile server sent them
  bytes: number;
  savedAt: string;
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
  marks!: EntityTable<Mark, "placeId">;
  tiles!: EntityTable<TileRow, "key">;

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
    // Topic 08: saved and visited places. Earlier tables are repeated by
    // Dexie automatically; only the new one is listed.
    this.version(2).stores({
      marks: "placeId, savedAt, visitedAt",
    });
    // Topic 09: map tiles stored with packs. Only `key` and the multi-entry
    // packIds are indexed; the bytes are stored, never queried.
    this.version(3).stores({
      tiles: "key, *packIds",
    });
  }
}
