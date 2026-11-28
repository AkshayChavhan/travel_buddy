import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TravelBuddyDB } from "@/lib/db/schema";
import { upsertPlaces } from "@/lib/db/queries";
import { samplePlaces } from "@/lib/demo/sample-pack";
import { markedIds, markedPlaces, toggleMark } from "@/lib/place/marks";

describe("marks", () => {
  let db: TravelBuddyDB;
  beforeEach(async () => {
    db = new TravelBuddyDB(`marks-${Math.random()}`);
    await upsertPlaces(db, samplePlaces);
  });
  afterEach(() => db.delete());

  it("toggles saved on and off, and removes an empty row", async () => {
    const id = samplePlaces[0].id;
    expect(await toggleMark(db, id, "savedAt")).toBe(true);
    expect((await db.marks.get(id))?.savedAt).toBeTruthy();
    expect(await toggleMark(db, id, "savedAt")).toBe(false);
    expect(await db.marks.get(id)).toBeUndefined();
  });

  it("saved and visited are independent on the same row", async () => {
    const id = samplePlaces[0].id;
    await toggleMark(db, id, "savedAt");
    await toggleMark(db, id, "visitedAt");
    await toggleMark(db, id, "savedAt");
    const row = await db.marks.get(id);
    expect(row?.savedAt).toBeUndefined();
    expect(row?.visitedAt).toBeTruthy();
  });

  it("lists marked places newest first and skips places no longer on the phone", async () => {
    const [a, b, c] = samplePlaces;
    await toggleMark(db, a.id, "savedAt");
    await new Promise((r) => setTimeout(r, 5));
    await toggleMark(db, b.id, "savedAt");
    await toggleMark(db, c.id, "visitedAt");
    await toggleMark(db, "gone", "savedAt"); // a mark for a place that was deleted with its pack
    const saved = await markedPlaces(db, "savedAt");
    expect(saved.map((s) => s.place.id)).toEqual([b.id, a.id]);
    expect(await markedIds(db, "savedAt")).toEqual(new Set([a.id, b.id, "gone"]));
    expect([...(await markedIds(db, "visitedAt"))]).toEqual([c.id]);
  });
});

describe("database upgrade to version 2", () => {
  const name = `upgrade-${Math.random()}`;
  afterEach(() => Dexie.delete(name));

  it("keeps version-1 data and adds the marks table", async () => {
    // A phone that installed topic 03's schema.
    const v1 = new Dexie(name);
    v1.version(1).stores({
      places: "id, geohash, category, score, *packIds",
      packs: "id, type, status",
      trips: "++id, startedAt",
      announcedLog: "++id, tripId, placeId, [tripId+placeId]",
      settings: "key",
      kv: "key",
    });
    await v1.table("places").put(samplePlaces[0]);
    await v1.table("settings").put({ key: "language", value: "hi" });
    v1.close();

    const v2 = new TravelBuddyDB(name);
    expect(await v2.places.get(samplePlaces[0].id)).toMatchObject({ name: samplePlaces[0].name });
    expect((await v2.settings.get("language"))?.value).toBe("hi");
    expect(v2.tables.map((t) => t.name)).toContain("marks");
    await toggleMark(v2, samplePlaces[0].id, "savedAt");
    expect(await v2.marks.count()).toBe(1);
    expect(v2.verno).toBeGreaterThanOrEqual(2); // later topics add versions; the point is the upgrade ran
    v2.close();
  });
});
