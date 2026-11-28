import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { upsertPlaces } from "@/lib/db/queries";
import { PlaceSchema, type Place } from "@/lib/domain/place";
import { distanceM } from "@/lib/engine/geo";
import { compassPoint, groupByCategory, placesAround } from "@/lib/place/nearby";

// The real Pune–Khandala pack: 284 places, so corner-trimming and sorting are
// exercised on real coordinates, not three hand-placed points.
const { places } = JSON.parse(readFileSync(new URL("../../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { places: unknown[] };
const pack: Place[] = places.map((p) => PlaceSchema.parse(p));
const karla = pack.find((p) => p.name === "Karla Caves")!;

describe("placesAround", () => {
  let db: TravelBuddyDB;
  beforeEach(async () => {
    db = new TravelBuddyDB(`nearby-${Math.random()}`);
    await upsertPlaces(db, pack);
  });
  afterEach(() => db.delete());

  it("matches a brute-force distance filter exactly, nearest first", async () => {
    const pos = { lat: karla.lat, lng: karla.lng };
    for (const r of [1_000, 2_000, 5_000, 10_000]) {
      const got = await placesAround(db, pos, r);
      const want = pack.filter((p) => distanceM(pos, p) <= r).sort((a, b) => distanceM(pos, a) - distanceM(pos, b));
      expect(got.map((g) => g.place.id)).toEqual(want.map((w) => w.id));
      for (let i = 1; i < got.length; i++) expect(got[i].distanceM).toBeGreaterThanOrEqual(got[i - 1].distanceM);
    }
  });

  it("can leave out the place you are standing at", async () => {
    // Nothing else sits within 2 km of Karla; Shirvata Dam is the nearest at ~3.4 km.
    expect(await placesAround(db, karla, 2_000, { exclude: karla.id })).toEqual([]);
    const got = await placesAround(db, karla, 5_000, { exclude: karla.id });
    expect(got.find((g) => g.place.id === karla.id)).toBeUndefined();
    expect(got[0].place.name).toBe("Shirvata Dam");
  });

  it("returns nothing far from any pack", async () => {
    expect(await placesAround(db, { lat: 28.6, lng: 77.2 }, 10_000)).toEqual([]);
  });
});

describe("groupByCategory", () => {
  it("keeps the fixed category order and drops empty groups", () => {
    const items = [
      { place: { ...karla, category: "museum" as const } },
      { place: { ...karla, id: "b", category: "fort" as const } },
      { place: { ...karla, id: "c", category: "fort" as const } },
    ];
    const groups = groupByCategory(items);
    expect(groups.map((g) => g.category)).toEqual(["fort", "museum"]);
    expect(groups[0].items).toHaveLength(2);
  });
});

describe("compassPoint", () => {
  it.each([
    [0, "north"],
    [22, "north"],
    [23, "north-east"],
    [45, "north-east"],
    [90, "east"],
    [135, "south-east"],
    [180, "south"],
    [225, "south-west"],
    [270, "west"],
    [315, "north-west"],
    [359, "north"],
    [-90, "west"],
  ])("%d° → %s", (deg, want) => {
    expect(compassPoint(deg)).toBe(want);
  });
});
