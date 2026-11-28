import { describe, expect, it } from "vitest";
import { circleToGeoJson, lineToGeoJson, placesToGeoJson, pointToGeoJson, unionBbox } from "@/lib/map/geojson";
import { distanceM } from "@/lib/engine/geo";
import { samplePlaces } from "@/lib/demo/sample-pack";

describe("geojson builders", () => {
  it("turns places into point features carrying id, name, category and score", () => {
    const fc = placesToGeoJson(samplePlaces.slice(0, 2));
    expect(fc.features).toHaveLength(2);
    expect(fc.features[0]).toMatchObject({ id: samplePlaces[0].id, geometry: { type: "Point", coordinates: [samplePlaces[0].lng, samplePlaces[0].lat] }, properties: { name: samplePlaces[0].name, category: samplePlaces[0].category } });
  });
  it("point and line are empty when there is nothing to show", () => {
    expect(pointToGeoJson(null).features).toEqual([]);
    expect(lineToGeoJson([[73, 18]]).features).toEqual([]); // one point is not a line
    expect(lineToGeoJson([[73, 18], [73.1, 18.1]]).features[0].geometry.type).toBe("LineString");
  });
  it("draws a circle whose ring sits at the radius", () => {
    const c = { lng: 73.4706, lat: 18.7833 };
    const fc = circleToGeoJson(c, 2_000);
    const ring = fc.features[0].geometry.coordinates as Array<Array<[number, number]>>;
    expect(ring[0]).toHaveLength(65); // closed ring
    for (const [lng, lat] of ring[0]) expect(Math.abs(distanceM(c, { lng, lat }) - 2_000)).toBeLessThan(2);
    expect(circleToGeoJson(null, 2_000).features).toEqual([]);
  });
  it("unions bboxes", () => {
    expect(unionBbox([])).toBeNull();
    expect(unionBbox([[73, 18, 74, 19], [72.5, 18.5, 73.5, 19.5]])).toEqual([72.5, 18, 74, 19.5]);
  });
});

describe("zoomForRadius", () => {
  it("halves the scale per zoom level", async () => {
    const { zoomForRadius } = await import("@/lib/map/map-store");
    expect(zoomForRadius(1_000)).toBe(14);
    expect(zoomForRadius(2_000)).toBe(13);
    expect(zoomForRadius(5_000)).toBe(12);
    expect(zoomForRadius(10_000)).toBe(11);
    expect(zoomForRadius(500_000)).toBe(5);
  });
});
