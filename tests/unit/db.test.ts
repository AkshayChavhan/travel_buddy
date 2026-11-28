import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { deletePack, getSettings, placesInCells, setSetting, upsertPlaces } from "@/lib/db/queries";
import { PlaceSchema, type Place } from "@/lib/domain/place";
import { DEFAULT_SETTINGS } from "@/lib/domain/settings";

// Two real places near Bhopal. Geohash precision 7 computed with ngeohash.encode(lat, lng, 7).
const bhimbetka: Place = PlaceSchema.parse({
  id: "wd:Q1066034",
  packIds: ["mp-region"],
  name: "Bhimbetka rock shelters",
  lat: 22.9389,
  lng: 77.6128,
  geohash: "tsp4qpg",
  category: "unesco",
  en: { famousFor: "Rock paintings up to 30,000 years old", teaser: "…", script: "…" },
  score: 92,
});
const sanchi: Place = PlaceSchema.parse({
  id: "wd:Q208470",
  packIds: ["mp-region", "bhopal-city"],
  name: "Sanchi Stupa",
  lat: 23.4794,
  lng: 77.7399,
  geohash: "tspm942",
  category: "unesco",
  en: { famousFor: "Oldest stone structure in India, a Buddhist stupa", teaser: "…", script: "…" },
  score: 95,
});

describe("TravelBuddyDB", () => {
  let db: TravelBuddyDB;
  beforeEach(() => {
    db = new TravelBuddyDB(`test-${Math.random()}`);
  });
  afterEach(() => db.delete());

  it("finds places by geohash prefix", async () => {
    await upsertPlaces(db, [bhimbetka, sanchi]);
    expect((await placesInCells(db, ["tsp4"])).map((p) => p.name)).toEqual(["Bhimbetka rock shelters"]);
    expect(await placesInCells(db, ["tsp"])).toHaveLength(2);
    expect(await placesInCells(db, ["xxx"])).toHaveLength(0);
    expect(await placesInCells(db, [])).toHaveLength(0);
  });

  it("deleting a pack keeps places another pack still owns", async () => {
    await upsertPlaces(db, [bhimbetka, sanchi]);
    await db.packs.put({
      id: "mp-region", type: "region", name: "MP", bbox: [74, 21, 82, 26], placeCount: 2, chunkCount: 1,
      sizeBytes: 1, version: "1", builtAt: "2026-01-01", languages: ["en"], status: "ready", chunksDone: 1,
    });
    await deletePack(db, "mp-region");
    const left = await db.places.toArray();
    expect(left.map((p) => p.id)).toEqual(["wd:Q208470"]);
    expect(left[0].packIds).toEqual(["bhopal-city"]);
    expect(await db.packs.count()).toBe(0);
  });

  it("settings merge stored rows over defaults", async () => {
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS);
    await setSetting(db, "rate", 1.3);
    await setSetting(db, "language", "hi");
    expect(await getSettings(db)).toMatchObject({ ...DEFAULT_SETTINGS, rate: 1.3, language: "hi" });
  });

  it("rejects a place with an impossible latitude", () => {
    expect(() => PlaceSchema.parse({ ...bhimbetka, lat: 123 })).toThrow();
  });
});
