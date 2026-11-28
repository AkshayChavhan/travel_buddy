// Corridor packs: a route from A to B, buffered a few kilometres each side.
// Routing uses the public OSRM demo server (fine for occasional pack builds;
// a self-hosted OSRM or a paid router is a later concern).

import buffer from "@turf/buffer";
import bbox from "@turf/bbox";
import pointToLineDistance from "@turf/point-to-line-distance";
import simplify from "@turf/simplify";
import { lineString, point } from "@turf/helpers";
import type { FetchLike, Bbox } from "../sources/overpass";

export type LngLat = [number, number];
export type Route = { coordinates: LngLat[]; distanceM: number; durationS: number };

export async function fetchRoute(from: LngLat, to: LngLat, opts: { fetch?: FetchLike; userAgent?: string } = {}): Promise<Route> {
  const fetchFn = opts.fetch ?? fetch;
  const url = `https://router.project-osrm.org/route/v1/driving/${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson&steps=false`;
  const res = await fetchFn(url, { headers: { "User-Agent": opts.userAgent ?? "travel-buddy-pack-builder/0.1" } });
  if (!res.ok) throw new Error(`OSRM → HTTP ${res.status}`);
  const data = (await res.json()) as { code: string; routes?: Array<{ distance: number; duration: number; geometry: { coordinates: LngLat[] } }> };
  const r = data.routes?.[0];
  if (data.code !== "Ok" || !r) throw new Error(`OSRM: no route (${data.code})`);
  return { coordinates: r.geometry.coordinates, distanceM: r.distance, durationS: r.duration };
}

/** Bounding box of the route buffered by `bufferKm` on each side, as the Overpass/Wikidata search area. */
export function corridorBbox(route: LngLat[], bufferKm: number): Bbox {
  const poly = buffer(lineString(route), bufferKm, { units: "kilometers" });
  if (!poly) throw new Error("buffer failed");
  const [west, south, east, north] = bbox(poly);
  return { west, south, east, north };
}

/** Keep only points within `bufferKm` of the route line. */
export function withinCorridor<T extends { lat: number; lng: number }>(items: T[], route: LngLat[], bufferKm: number): T[] {
  const line = lineString(route);
  return items.filter((p) => pointToLineDistance(point([p.lng, p.lat]), line, { units: "kilometers" }) <= bufferKm);
}

/** A lighter polyline for storing with the pack and drawing on the phone (~every 50 m). */
export function simplifyRoute(route: LngLat[], toleranceDeg = 0.0005): LngLat[] {
  return simplify(lineString(route), { tolerance: toleranceDeg, highQuality: false }).geometry.coordinates as LngLat[];
}
