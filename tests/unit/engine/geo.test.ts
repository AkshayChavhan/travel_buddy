import { describe, expect, it } from "vitest";
import { bearingDeg, coverCells, destination, distanceM, geohash, lookaheadBbox, relativeAngleDeg } from "@/lib/engine/geo";

// Reference values from the Movable Type great-circle calculator and OSM.
const bhopal = { lat: 23.2599, lng: 77.4126 };
const sanchi = { lat: 23.4794, lng: 77.7399 };
const pune = { lat: 18.5204, lng: 73.8567 };
const mumbai = { lat: 19.076, lng: 72.8777 };

describe("distanceM", () => {
  it("Bhopal to Sanchi is about 41.5 km", () => {
    expect(distanceM(bhopal, sanchi) / 1000).toBeCloseTo(41.5, 0);
  });
  it("Pune to Mumbai city centres are about 120 km apart", () => {
    expect(distanceM(pune, mumbai) / 1000).toBeCloseTo(120.2, 0);
  });
  it("is zero for the same point and symmetric", () => {
    expect(distanceM(pune, pune)).toBe(0);
    expect(distanceM(pune, mumbai)).toBeCloseTo(distanceM(mumbai, pune), 6);
  });
});

describe("bearingDeg", () => {
  it("north is 0, east is 90, south is 180, west is 270", () => {
    expect(bearingDeg(pune, { ...pune, lat: pune.lat + 0.1 })).toBeCloseTo(0, 1);
    expect(bearingDeg(pune, { ...pune, lng: pune.lng + 0.1 })).toBeCloseTo(90, 1);
    expect(bearingDeg(pune, { ...pune, lat: pune.lat - 0.1 })).toBeCloseTo(180, 1);
    expect(bearingDeg(pune, { ...pune, lng: pune.lng - 0.1 })).toBeCloseTo(270, 1);
  });
  it("Pune to Mumbai points north-west (about 301°)", () => {
    expect(bearingDeg(pune, mumbai)).toBeCloseTo(301, 0);
  });
});

describe("relativeAngleDeg", () => {
  it("left is negative, right is positive, straight ahead is zero", () => {
    expect(relativeAngleDeg(90, 90)).toBe(0);
    expect(relativeAngleDeg(90, 120)).toBe(30);
    expect(relativeAngleDeg(90, 60)).toBe(-30);
  });
  it("wraps around north", () => {
    expect(relativeAngleDeg(350, 10)).toBe(20);
    expect(relativeAngleDeg(10, 350)).toBe(-20);
    expect(relativeAngleDeg(0, 180)).toBe(180);
  });
});

describe("destination", () => {
  it("round-trips with distance and bearing", () => {
    const p = destination(pune, 45, 10_000);
    expect(distanceM(pune, p)).toBeCloseTo(10_000, -1);
    expect(bearingDeg(pune, p)).toBeCloseTo(45, 1);
  });
});

describe("lookaheadBbox and coverCells", () => {
  it("driving north: box extends mostly north of the position", () => {
    const b = lookaheadBbox(pune, 0, 5_000, 2_000);
    expect(b.maxLat - pune.lat).toBeGreaterThan(0.04); // ~5 km
    expect(pune.lat - b.minLat).toBeLessThan(0.006); // ~500 m behind
    expect(b.maxLng - b.minLng).toBeCloseTo(0.038, 2); // ~4 km wide at this latitude
  });
  it("no heading: square around the position", () => {
    const b = lookaheadBbox(pune, null, 5_000, 1_000);
    expect(b.maxLat - pune.lat).toBeCloseTo(pune.lat - b.minLat, 5);
  });
  it("covers the box with a bounded number of cells", () => {
    const b = lookaheadBbox(pune, 0, 10_000, 4_000);
    const cells = coverCells(b, 16);
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.length).toBeLessThanOrEqual(16);
    // A point inside the box must start with one of the cells.
    const inside = geohash(destination(pune, 0, 3_000));
    expect(cells.some((c) => inside.startsWith(c))).toBe(true);
  });
  it("a small walking box uses fine cells", () => {
    const b = lookaheadBbox(pune, 90, 300, 400);
    const cells = coverCells(b, 16);
    expect(cells[0].length).toBeGreaterThanOrEqual(6);
  });
});
