import { bearingDeg, distanceM, type LatLng } from "./geo";

// Turns raw, jittery GPS fixes into a steadier estimate of where the
// traveller is, how fast they move and which way they face (PLAN 5.1).

export type RawFix = {
  lat: number;
  lng: number;
  accuracyM: number; // 68% radius reported by the device
  speedMps: number | null; // null when the device does not know
  headingDeg: number | null; // null when stationary or unknown
  at: number; // epoch ms
};

export type Estimate = {
  lat: number;
  lng: number;
  accuracyM: number;
  speedMps: number; // never null: derived from movement when the device gives none
  headingDeg: number | null; // null when there is no trustworthy direction yet
  headingSource: "device" | "track" | "none";
  at: number;
};

const WINDOW = 5; // fixes kept for smoothing
const MIN_HEADING_SPEED_MPS = 3; // ~11 km/h: below this the device compass heading is noise
const MIN_TRACK_MOVE_M = 15; // need this much movement to derive a heading from the track
const MAX_ACCURACY_M = 100; // worse fixes are ignored entirely

export class PositionTracker {
  private fixes: RawFix[] = [];
  private lastHeading: number | null = null;

  reset() {
    this.fixes = [];
    this.lastHeading = null;
  }

  /** Returns null when the fix is too inaccurate to use. */
  push(fix: RawFix): Estimate | null {
    if (fix.accuracyM > MAX_ACCURACY_M) return null;
    this.fixes.push(fix);
    if (this.fixes.length > WINDOW) this.fixes.shift();
    return this.estimate();
  }

  private estimate(): Estimate {
    const fixes = this.fixes;
    const latest = fixes[fixes.length - 1];

    // Position: accuracy-weighted mean of the window. Recent, precise fixes
    // dominate; a single wild fix is diluted rather than followed.
    let wSum = 0;
    let lat = 0;
    let lng = 0;
    fixes.forEach((f, i) => {
      const w = (i + 1) / (f.accuracyM + 1);
      wSum += w;
      lat += f.lat * w;
      lng += f.lng * w;
    });
    const pos: LatLng = { lat: lat / wSum, lng: lng / wSum };

    // Speed: trust the device, else distance over time across the window.
    let speedMps = latest.speedMps ?? 0;
    if (latest.speedMps === null && fixes.length >= 2) {
      const first = fixes[0];
      const dt = (latest.at - first.at) / 1000;
      speedMps = dt > 0 ? distanceM(first, latest) / dt : 0;
    }

    // Heading: device heading when moving fast enough, else the direction of
    // travel across the window if we moved a meaningful distance, else keep
    // the last known heading (a car at a red light still faces somewhere).
    let headingDeg: number | null = null;
    let headingSource: Estimate["headingSource"] = "none";
    if (latest.headingDeg !== null && speedMps >= MIN_HEADING_SPEED_MPS) {
      headingDeg = latest.headingDeg;
      headingSource = "device";
    } else if (fixes.length >= 2) {
      const first = fixes[0];
      if (distanceM(first, latest) >= MIN_TRACK_MOVE_M) {
        headingDeg = bearingDeg(first, latest);
        headingSource = "track";
      }
    }
    if (headingDeg === null && this.lastHeading !== null) {
      headingDeg = this.lastHeading;
      headingSource = "track";
    }
    if (headingDeg !== null) this.lastHeading = headingDeg;

    return { ...pos, accuracyM: latest.accuracyM, speedMps, headingDeg, headingSource, at: latest.at };
  }
}
