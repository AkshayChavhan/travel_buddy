import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { upsertPlaces } from "@/lib/db/queries";
import { samplePlaces } from "@/lib/demo/sample-pack";
import { lastTrip, pathBbox, tripDuration } from "@/lib/trips/trips";

describe("trips", () => {
  let db: TravelBuddyDB;
  beforeEach(async () => {
    db = new TravelBuddyDB(`trips-${Math.random()}`);
    await upsertPlaces(db, samplePlaces);
  });
  afterEach(() => db.delete());

  it("returns the newest trip with the places it announced, once each, in order heard", async () => {
    const [a, b, c] = samplePlaces;
    const old = (await db.trips.add({ startedAt: "2026-11-01T10:00:00Z", endedAt: "2026-11-01T10:30:00Z", distanceKm: 10, announcedCount: 1, path: [] })) as number;
    await db.announcedLog.add({ tripId: old, placeId: c.id, at: "2026-11-01T10:05:00Z", kind: "announce" });
    const id = (await db.trips.add({ startedAt: "2026-11-28T09:00:00Z", endedAt: "2026-11-28T09:48:00Z", distanceKm: 67.2, announcedCount: 3, path: [[73.4, 18.7], [73.5, 18.75]] })) as number;
    await db.announcedLog.bulkAdd([
      { tripId: id, placeId: b.id, at: "2026-11-28T09:10:00Z", kind: "announce" },
      { tripId: id, placeId: a.id, at: "2026-11-28T09:20:00Z", kind: "announce" },
      { tripId: id, placeId: b.id, at: "2026-11-28T09:21:00Z", kind: "repeat" },
      { tripId: id, placeId: a.id, at: "2026-11-28T09:22:00Z", kind: "more" },
      { tripId: id, placeId: "gone", at: "2026-11-28T09:30:00Z", kind: "announce" }, // its pack was deleted
    ]);
    const last = await lastTrip(db);
    expect(last?.trip.id).toBe(id);
    expect(last?.heard.map((p) => p.id)).toEqual([b.id, a.id]);
    expect(tripDuration(last!.trip)).toBe("48 min");
  });

  it("is null with no trips, and a running trip has no duration", async () => {
    expect(await lastTrip(db)).toBeNull();
    await db.trips.add({ startedAt: "2026-11-28T09:00:00Z", distanceKm: 0, announcedCount: 0, path: [] });
    const last = await lastTrip(db);
    expect(tripDuration(last!.trip)).toBeNull();
    expect(last?.heard).toEqual([]);
  });

  it("frames a path and formats long durations", () => {
    expect(pathBbox([[73.4, 18.7]])).toBeNull();
    expect(pathBbox([[73.4, 18.7], [73.5, 18.6], [73.45, 18.8]])).toEqual([73.4, 18.6, 73.5, 18.8]);
    expect(tripDuration({ startedAt: "2026-11-28T09:00:00Z", endedAt: "2026-11-28T10:05:00Z", distanceKm: 0, announcedCount: 0, path: [] })).toBe("1 h 05 min");
  });
});
