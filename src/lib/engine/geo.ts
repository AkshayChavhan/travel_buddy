import ngeohash from "ngeohash";

// Pure geometry for the guide. Everything here is a plain function of numbers
// so it runs identically in the browser, in Node tests, and in a replay.

export type LatLng = { lat: number; lng: number };

const R = 6371008.8; // mean Earth radius in metres (IUGG)
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in metres (haversine). Accurate to ~0.5% which is plenty for "5 km ahead". */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Initial bearing from a to b, degrees clockwise from north, 0 ≤ result < 360. */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Signed difference target − heading, normalised to −180 < result ≤ 180. Negative = left. */
export function relativeAngleDeg(headingDeg: number, targetBearingDeg: number): number {
  let d = (targetBearingDeg - headingDeg) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/** Point reached by travelling `distM` metres from `from` on `bearing` (degrees). */
export function destination(from: LatLng, bearing: number, distM: number): LatLng {
  const δ = distM / R;
  const θ = toRad(bearing);
  const φ1 = toRad(from.lat);
  const λ1 = toRad(from.lng);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: toDeg(φ2), lng: ((toDeg(λ2) + 540) % 360) - 180 };
}

export type Bbox = { minLat: number; minLng: number; maxLat: number; maxLng: number };

/**
 * Bounding box of the area the guide should look at. Driving: a rectangle
 * ahead of the traveller, `aheadM` long and `halfWidthM` to each side, plus a
 * little behind so a place just passed is still visible. Stopped or no
 * heading: a square of `halfWidthM` around the position.
 */
export function lookaheadBbox(pos: LatLng, headingDeg: number | null, aheadM: number, halfWidthM: number): Bbox {
  const pts: LatLng[] = [pos];
  if (headingDeg === null) {
    for (const b of [0, 90, 180, 270]) pts.push(destination(pos, b, halfWidthM));
  } else {
    const back = destination(pos, (headingDeg + 180) % 360, Math.min(halfWidthM, 500));
    const front = destination(pos, headingDeg, aheadM);
    for (const base of [back, front]) {
      pts.push(destination(base, (headingDeg + 90) % 360, halfWidthM));
      pts.push(destination(base, (headingDeg + 270) % 360, halfWidthM));
    }
  }
  return {
    minLat: Math.min(...pts.map((p) => p.lat)),
    maxLat: Math.max(...pts.map((p) => p.lat)),
    minLng: Math.min(...pts.map((p) => p.lng)),
    maxLng: Math.max(...pts.map((p) => p.lng)),
  };
}

/**
 * Geohash prefixes that together cover the bbox. Starts fine (precision 6,
 * ~1.2 km × 0.6 km cells) and coarsens until at most `maxCells` are needed,
 * so one IndexedDB `startsWithAnyOf` query stays cheap whatever the lookahead.
 * Coarser cells over-fetch a little; the caller filters by exact distance.
 */
export function coverCells(b: Bbox, maxCells = 16, finest = 6): string[] {
  for (let precision = finest; precision >= 1; precision--) {
    const cells = ngeohash.bboxes(b.minLat, b.minLng, b.maxLat, b.maxLng, precision);
    if (cells.length <= maxCells) return cells;
  }
  return ngeohash.bboxes(b.minLat, b.minLng, b.maxLat, b.maxLng, 1);
}

export const geohash = (p: LatLng, precision = 7) => ngeohash.encode(p.lat, p.lng, precision);
