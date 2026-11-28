import { describe, expect, it } from "vitest";
import { clusterCandidates, partition } from "@/lib/engine/cluster";
import { destination, geohash } from "@/lib/engine/geo";
import type { Candidate } from "@/lib/engine/candidates";
import type { Place } from "@/lib/domain/place";

const me = { lat: 18.75, lng: 73.4 };
let n = 0;
const cand = (p: { lat: number; lng: number }, score: number, relDeg: number | null = -60): Candidate => {
  const place: Place = {
    id: `p${n++}`, packIds: [], name: `P${n}`, lat: p.lat, lng: p.lng, geohash: geohash(p), category: "temple",
    en: { famousFor: "", teaser: "", script: "" }, translations: {}, facts: {}, practical: {}, images: [], score, sources: {},
  };
  return { place, distanceM: 1_000, bearingDeg: 0, relDeg };
};

describe("clusterCandidates", () => {
  it("chains places within 800 m into one group and leaves far ones alone", () => {
    const base = destination(me, 0, 3_000);
    const a = cand(base, 50);
    const b = cand(destination(base, 90, 500), 70); // 500 m from a
    const c = cand(destination(base, 90, 1_000), 60); // 500 m from b, 1 km from a: chained
    const d = cand(destination(base, 180, 3_000), 90); // alone
    const clusters = clusterCandidates([a, b, c, d]);
    expect(clusters.map((cl) => cl.members.length).sort()).toEqual([1, 3]);
    const big = clusters.find((cl) => cl.members.length === 3)!;
    expect(big.members.map((m) => m.place.score)).toEqual([70, 60, 50]); // sorted by score
    expect(big.relDeg).toBe(-60);
  });

  it("centroid lies between the members", () => {
    const base = destination(me, 0, 2_000);
    const [cl] = clusterCandidates([cand(base, 1), cand(destination(base, 90, 400), 1)]);
    expect(cl.centroid.lng).toBeGreaterThan(base.lng);
    expect(cl.centroid.lat).toBeCloseTo(base.lat, 4);
  });
});

describe("partition", () => {
  it("three or more together become a group; pairs and singles stay individual", () => {
    const base = destination(me, 0, 2_000);
    const trio = [cand(base, 1), cand(destination(base, 90, 300), 2), cand(destination(base, 0, 300), 3)];
    const pair = [cand(destination(base, 0, 5_000), 4), cand(destination(base, 0, 5_300), 5)];
    const lone = cand(destination(base, 90, 5_000), 6);
    const { groups, singles } = partition([...trio, ...pair, lone]);
    expect(groups).toHaveLength(1);
    expect(groups[0].members).toHaveLength(3);
    expect(singles.map((c) => c.place.score).sort()).toEqual([4, 5, 6]);
  });
  it("handles empty input", () => {
    expect(partition([])).toEqual({ groups: [], singles: [] });
  });
});
