import { bearingDeg, destination, distanceM, type LatLng } from "./geo";
import type { RawFix } from "./tracker";

// Turns a route into the stream of fixes a phone would produce, so the whole
// engine can be driven in a test or a desktop demo without leaving the chair.

/** Minimal GPX reader: every <trkpt>/<rtept>/<wpt> in document order. No DOM needed. */
export function parseGpx(xml: string): LatLng[] {
  const out: LatLng[] = [];
  const re = /<(?:trkpt|rtept|wpt)\b[^>]*\blat="([-\d.]+)"[^>]*\blon="([-\d.]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out.push({ lat: Number(m[1]), lng: Number(m[2]) });
  return out;
}

export type ReplayOptions = {
  speedKmh: number; // constant speed along the route
  hz?: number; // fixes per second (default 1)
  startAt?: number; // epoch ms of the first fix
  accuracyM?: number;
  deviceHeading?: boolean; // report heading from the device (default true)
  deviceSpeed?: boolean; // report speed from the device (default true)
};

/** Fixes at regular intervals along the polyline, as if driven at constant speed. */
export function routeToFixes(route: LatLng[], opts: ReplayOptions): RawFix[] {
  const hz = opts.hz ?? 1;
  const step = (opts.speedKmh / 3.6) / hz; // metres between fixes
  const startAt = opts.startAt ?? 0;
  const fixes: RawFix[] = [];
  let i = 0;
  let carry = 0; // distance already consumed on the current segment
  let t = 0;
  const push = (p: LatLng, heading: number) =>
    fixes.push({
      lat: p.lat,
      lng: p.lng,
      accuracyM: opts.accuracyM ?? 8,
      speedMps: opts.deviceSpeed === false ? null : opts.speedKmh / 3.6,
      headingDeg: opts.deviceHeading === false ? null : heading,
      at: startAt + Math.round((t++ * 1000) / hz),
    });
  if (route.length === 0) return fixes;
  push(route[0], route.length > 1 ? bearingDeg(route[0], route[1]) : 0);
  while (i < route.length - 1) {
    const a = route[i];
    const b = route[i + 1];
    const len = distanceM(a, b);
    const heading = bearingDeg(a, b);
    let along = carry + step;
    while (along <= len) {
      push(destination(a, heading, along), heading);
      along += step;
    }
    carry = along - len - step; // leftover to carry into the next segment
    i++;
  }
  return fixes;
}

/** Hold still at a point for `seconds`, continuing the clock from the last fix. */
export function stationaryFixes(at: LatLng, seconds: number, startAt: number, heading: number | null = null): RawFix[] {
  return Array.from({ length: seconds }, (_, k) => ({
    lat: at.lat,
    lng: at.lng,
    accuracyM: 8,
    speedMps: 0,
    headingDeg: heading,
    at: startAt + k * 1000,
  }));
}
