import { describe, expect, it } from "vitest";
import { cellsToQuery, searchAreaFor, selectCandidates } from "@/lib/engine/candidates";
import { destination, geohash } from "@/lib/engine/geo";
import type { Place } from "@/lib/domain/place";

const me = { lat: 18.75, lng: 73.4 };
let n = 0;
const place = (p: { lat: number; lng: number }, score: number, category: Place["category"] = "fort"): Place => ({
  id: `p${n++}`, packIds: ["t"], name: `Place ${n}`, lat: p.lat, lng: p.lng, geohash: geohash(p), category,
  en: { famousFor: "famous", teaser: "", script: "" }, translations: {}, facts: {}, practical: {}, images: [], score, sources: {},
});

describe("searchAreaFor", () => {
  it("driving looks further the faster you go, within 3..10 km", () => {
    expect(searchAreaFor("driving", 10, 5).aheadM).toBe(3_000); // 36 km/h → 1.2 km, clamped up
    expect(searchAreaFor("driving", 25, 5).aheadM).toBe(3_000); // 90 km/h → 3 km
    expect(searchAreaFor("driving", 25, 8).aheadM).toBe(3_000);
    expect(searchAreaFor("driving", 40, 10).aheadM).toBe(4_800); // 144 km/h → 4.8 km
    expect(searchAreaFor("driving", 100, 10).aheadM).toBe(10_000); // clamped down
  });
  it("walking and stopped use tight radii and lower thresholds", () => {
    expect(searchAreaFor("walking", 1.2)).toMatchObject({ aheadM: 300, halfWidthM: 400, minScore: 30 });
    expect(searchAreaFor("stopped", 0)).toMatchObject({ aheadM: 0, halfWidthM: 2_000, minScore: 0 });
  });
});

describe("selectCandidates while driving north", () => {
  const area = searchAreaFor("driving", 25, 5); // 3 km ahead, 4 km each side
  const ahead = place(destination(me, 0, 2_000), 90);
  const leftAhead = place(destination(me, 330, 2_000), 80);
  const rightSide = place(destination(me, 90, 1_000), 70);
  const behind = place(destination(me, 180, 2_000), 95);
  const tooFar = place(destination(me, 0, 6_000), 99);
  const minor = place(destination(me, 0, 1_000), 20);
  const farSide = place(destination(me, 60, 5_000), 90); // 4.3 km to the side, 2.5 km ahead

  it("keeps ahead, side and diagonal places, drops behind, too far, minor and outside the corridor", () => {
    const got = selectCandidates([ahead, leftAhead, rightSide, behind, tooFar, minor, farSide], me, 0, area);
    expect(got.map((c) => c.place.id)).toEqual([ahead.id, leftAhead.id, rightSide.id]);
  });
  it("reports distance and signed relative angle", () => {
    const [c] = selectCandidates([leftAhead], me, 0, area);
    expect(c.distanceM).toBeCloseTo(2_000, -1);
    expect(c.relDeg).toBeCloseTo(-30, 0);
  });
  it("sorts by score then distance", () => {
    const near = place(destination(me, 0, 500), 80);
    const got = selectCandidates([rightSide, near, ahead], me, 0, area);
    expect(got.map((c) => c.place.score)).toEqual([90, 80, 70]);
  });
});

describe("selectCandidates when stopped", () => {
  it("returns everything within 2 km regardless of score or heading, with relDeg null", () => {
    const area = searchAreaFor("stopped", 0);
    const a = place(destination(me, 180, 1_500), 5);
    const b = place(destination(me, 45, 2_500), 99);
    const got = selectCandidates([a, b], me, null, area);
    expect(got.map((c) => c.place.id)).toEqual([a.id]);
    expect(got[0].relDeg).toBeNull();
  });
});

describe("cellsToQuery", () => {
  it("produces a bounded set of prefixes that cover a place ahead", () => {
    const area = searchAreaFor("driving", 30, 10);
    const cells = cellsToQuery(me, 0, area);
    expect(cells.length).toBeLessThanOrEqual(16);
    const p = geohash(destination(me, 10, 3_000));
    expect(cells.some((c) => p.startsWith(c))).toBe(true);
  });
});
