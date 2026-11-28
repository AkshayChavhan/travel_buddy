import { describe, expect, it } from "vitest";
import { PositionTracker, type RawFix } from "@/lib/engine/tracker";
import { destination, distanceM } from "@/lib/engine/geo";

const origin = { lat: 18.75, lng: 73.4 };
const fix = (p: { lat: number; lng: number }, at: number, extra: Partial<RawFix> = {}): RawFix => ({
  lat: p.lat,
  lng: p.lng,
  accuracyM: 8,
  speedMps: null,
  headingDeg: null,
  at,
  ...extra,
});

describe("PositionTracker", () => {
  it("ignores fixes with terrible accuracy", () => {
    const t = new PositionTracker();
    expect(t.push(fix(origin, 0, { accuracyM: 500 }))).toBeNull();
  });

  it("derives speed and heading from the track when the device gives none", () => {
    const t = new PositionTracker();
    // 20 m/s due east, one fix per second.
    let e = t.push(fix(origin, 0));
    for (let i = 1; i <= 4; i++) e = t.push(fix(destination(origin, 90, 20 * i), i * 1000));
    expect(e!.speedMps).toBeCloseTo(20, 0);
    expect(e!.headingDeg).toBeCloseTo(90, 0);
    expect(e!.headingSource).toBe("track");
  });

  it("prefers the device heading when moving fast", () => {
    const t = new PositionTracker();
    let e = t.push(fix(origin, 0, { speedMps: 15, headingDeg: 45 }));
    e = t.push(fix(destination(origin, 90, 15), 1000, { speedMps: 15, headingDeg: 47 }));
    expect(e!.headingDeg).toBe(47);
    expect(e!.headingSource).toBe("device");
  });

  it("keeps the last heading while stopped, and reports none when it never had one", () => {
    const t = new PositionTracker();
    expect(t.push(fix(origin, 0))!.headingDeg).toBeNull();
    for (let i = 1; i <= 3; i++) t.push(fix(destination(origin, 180, 20 * i), i * 1000));
    const stopped = destination(origin, 180, 60);
    let e = t.push(fix(stopped, 4000, { speedMps: 0 }));
    for (let i = 5; i < 12; i++) e = t.push(fix(stopped, i * 1000, { speedMps: 0 }));
    expect(e!.speedMps).toBe(0);
    expect(e!.headingDeg).toBeCloseTo(180, 0);
  });

  it("smooths a single wild fix instead of jumping to it", () => {
    const t = new PositionTracker();
    for (let i = 0; i < 4; i++) t.push(fix(origin, i * 1000, { speedMps: 0 }));
    const wild = destination(origin, 0, 80);
    const e = t.push(fix(wild, 4000, { speedMps: 0, accuracyM: 40 }));
    expect(distanceM(origin, e!)).toBeLessThan(30);
  });
});
