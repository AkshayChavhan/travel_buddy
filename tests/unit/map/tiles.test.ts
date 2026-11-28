import { describe, expect, it } from "vitest";
import { countPyramid, lngLatToTile, maxZoomForBbox, parseTileKey, tileKey, tileUrl, tilesForBbox, tilesForPack } from "@/lib/map/tiles";

// Reference tiles computed with the standard slippy-map formula; Karla Caves
// (18.7833 N, 73.4706 E) and a few world points.
describe("lngLatToTile", () => {
  it("matches known slippy-map tiles", () => {
    expect(lngLatToTile(0, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(lngLatToTile(0, 0, 1)).toEqual({ x: 1, y: 1 });
    expect(lngLatToTile(-180, 85, 1)).toEqual({ x: 0, y: 0 });
    expect(lngLatToTile(73.4706, 18.7833, 14)).toEqual({ x: 11535, y: 7321 });
    expect(lngLatToTile(73.4706, 18.7833, 10)).toEqual({ x: 720, y: 457 });
  });
  it("clamps the poles and the antimeridian", () => {
    expect(lngLatToTile(180, -90, 3)).toEqual({ x: 7, y: 7 });
    expect(lngLatToTile(-180, 90, 3)).toEqual({ x: 0, y: 0 });
  });
});

const corridor: [number, number, number, number] = [73.35, 18.6, 73.65, 18.85]; // the demo bbox, ~0.3° × 0.25°
const district: [number, number, number, number] = [73.3, 17.9, 74.4, 19.2]; // Pune district preset

describe("tilesForBbox", () => {
  it("covers the corner tiles and nothing outside", () => {
    const z = 12;
    const tiles = tilesForBbox(corridor, z);
    const tl = lngLatToTile(corridor[0], corridor[3], z);
    const br = lngLatToTile(corridor[2], corridor[1], z);
    expect(tiles.length).toBe((br.x - tl.x + 1) * (br.y - tl.y + 1));
    expect(tiles[0]).toEqual({ z, ...tl });
    expect(tiles[tiles.length - 1]).toEqual({ z, ...br });
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(tl.x);
      expect(t.x).toBeLessThanOrEqual(br.x);
    }
  });
  it("is one tile at zoom 0", () => {
    expect(tilesForBbox(district, 0)).toEqual([{ z: 0, x: 0, y: 0 }]);
  });
});

describe("maxZoomForBbox", () => {
  it("gives a corridor full street detail and a district a coarser cap, both within budget", () => {
    expect(maxZoomForBbox(corridor)).toBe(14);
    const zd = maxZoomForBbox(district);
    expect(zd).toBeLessThan(14);
    expect(zd).toBeGreaterThanOrEqual(10);
    expect(countPyramid(district, zd)).toBeLessThanOrEqual(2_500);
    expect(countPyramid(district, zd + 1)).toBeGreaterThan(2_500);
  });
  it("never goes below the floor even for a huge box", () => {
    expect(maxZoomForBbox([60, 5, 100, 40])).toBe(10);
  });
});

describe("tilesForPack", () => {
  it("lists shallow zooms first and every zoom up to the cap", () => {
    const tiles = tilesForPack(corridor);
    expect(tiles[0]).toEqual({ z: 0, x: 0, y: 0 });
    expect(tiles[tiles.length - 1].z).toBe(14);
    expect(tiles.length).toBe(countPyramid(corridor, 14));
    expect(tiles.length).toBeLessThanOrEqual(2_500);
    for (let i = 1; i < tiles.length; i++) expect(tiles[i].z).toBeGreaterThanOrEqual(tiles[i - 1].z);
  });
});

describe("keys and urls", () => {
  it("round-trips a key and fills a template", () => {
    const t = { z: 14, x: 11535, y: 7315 };
    expect(parseTileKey(tileKey(t))).toEqual(t);
    expect(parseTileKey("a/b/c")).toBeNull();
    expect(tileUrl("https://h/p/{z}/{x}/{y}.pbf", t)).toBe("https://h/p/14/11535/7315.pbf");
  });
});
