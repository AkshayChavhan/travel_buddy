import type { Place } from "@/lib/domain/place";
import { destination } from "@/lib/engine/geo";

// GeoJSON builders for the map sources. Pure, so they are unit-testable and
// the map component stays about MapLibre only.

export type FC = { type: "FeatureCollection"; features: Array<{ type: "Feature"; id?: string | number; geometry: { type: "Point" | "LineString" | "Polygon"; coordinates: unknown }; properties: Record<string, unknown> }> };

export function placesToGeoJson(places: Place[]): FC {
  return {
    type: "FeatureCollection",
    features: places.map((p) => ({
      type: "Feature",
      id: p.id,
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { id: p.id, name: p.name, category: p.category, score: p.score },
    })),
  };
}

export function pointToGeoJson(pos: { lng: number; lat: number } | null): FC {
  return { type: "FeatureCollection", features: pos ? [{ type: "Feature", geometry: { type: "Point", coordinates: [pos.lng, pos.lat] }, properties: {} }] : [] };
}

export function lineToGeoJson(path: Array<[number, number]> | null): FC {
  return { type: "FeatureCollection", features: path && path.length > 1 ? [{ type: "Feature", geometry: { type: "LineString", coordinates: path }, properties: {} }] : [] };
}

/** A circle as a 64-point polygon, in the same geo maths the engine uses. */
export function circleToGeoJson(center: { lng: number; lat: number } | null, radiusM: number | null): FC {
  if (!center || !radiusM) return { type: "FeatureCollection", features: [] };
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= 64; i++) {
    const p = destination(center, (i * 360) / 64, radiusM);
    ring.push([p.lng, p.lat]);
  }
  return { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: {} }] };
}

/** Union of pack bboxes [w, s, e, n], or null when there are none. */
export function unionBbox(boxes: Array<[number, number, number, number]>): [number, number, number, number] | null {
  if (boxes.length === 0) return null;
  return boxes.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
}
