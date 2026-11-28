import type { AnnouncedLogEntry, TravelBuddyDB, Trip } from "@/lib/db/schema";
import type { Place } from "@/lib/domain/place";

// Reading back what a guide session recorded (topic 05 wrote it).

export type TripWithPlaces = {
  trip: Trip;
  heard: Place[]; // announced places in the order they were heard, each once
};

export async function lastTrip(db: TravelBuddyDB): Promise<TripWithPlaces | null> {
  const trip = await db.trips.orderBy("startedAt").last();
  if (!trip || trip.id === undefined) return null;
  return { trip, heard: await heardPlaces(db, trip.id) };
}

export async function heardPlaces(db: TravelBuddyDB, tripId: number): Promise<Place[]> {
  const log: AnnouncedLogEntry[] = await db.announcedLog.where("tripId").equals(tripId).sortBy("at");
  const ids: string[] = [];
  for (const e of log) if (e.kind === "announce" && !ids.includes(e.placeId)) ids.push(e.placeId);
  const places = await db.places.bulkGet(ids);
  return places.filter((p): p is Place => p !== undefined);
}

/** [w, s, e, n] around a path, or null for fewer than two points. */
export function pathBbox(path: Array<[number, number]>): [number, number, number, number] | null {
  if (path.length < 2) return null;
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [lng, lat] of path) {
    w = Math.min(w, lng); e = Math.max(e, lng); s = Math.min(s, lat); n = Math.max(n, lat);
  }
  return [w, s, e, n];
}

/** "48 min" or "1 h 05 min"; null while the trip is still running. */
export function tripDuration(trip: Trip): string | null {
  if (!trip.endedAt) return null;
  const mins = Math.max(1, Math.round((Date.parse(trip.endedAt) - Date.parse(trip.startedAt)) / 60_000));
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")} min`;
}
