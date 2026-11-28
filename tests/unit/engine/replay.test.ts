import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GuideEngine } from "@/lib/engine/guide-engine";
import { parseGpx, routeToFixes, stationaryFixes } from "@/lib/engine/replay";
import { distanceM } from "@/lib/engine/geo";
import { DEFAULT_SETTINGS } from "@/lib/domain/settings";
import { samplePlaceSource } from "../../fixtures/sample-pack";
import type { AnnouncerAction } from "@/lib/engine/announcer";

const gpx = readFileSync(new URL("../../fixtures/pune-lonavala.gpx", import.meta.url), "utf8");
const route = parseGpx(gpx);

describe("replay helpers", () => {
  it("parses the route points", () => {
    expect(route).toHaveLength(10);
    expect(route[0]).toEqual({ lat: 18.56, lng: 73.77 });
  });
  it("produces one fix per second at the requested speed", () => {
    const fixes = routeToFixes(route.slice(0, 2), { speedKmh: 72 }); // 20 m/s
    expect(fixes[1].at - fixes[0].at).toBe(1000);
    expect(distanceM(fixes[0], fixes[1])).toBeCloseTo(20, 0);
    expect(fixes[fixes.length - 1].at / 1000).toBeCloseTo(distanceM(route[0], route[1]) / 20, -1);
  });
});

async function drive(speedKmh: number, opts: { deviceHeading?: boolean } = {}) {
  const engine = new GuideEngine(samplePlaceSource, { ...DEFAULT_SETTINGS, lookaheadKm: 5 });
  const fixes = routeToFixes(route, { speedKmh, ...opts });
  const log: Array<{ at: number; mode: string; action: AnnouncerAction }> = [];
  let busyUntil = 0;
  for (const fix of fixes) {
    const r = await engine.tick(fix, { busy: fix.at < busyUntil, paused: false });
    for (const action of r.actions) {
      log.push({ at: fix.at, mode: r.mode, action });
      busyUntil = fix.at + 6_000; // pretend each utterance takes 6 s
    }
  }
  return { log, fixes, engine };
}

describe("a simulated drive from Pune towards Khandala at 80 km/h", () => {
  it("announces the right landmarks on the right side, never the minor ones, each once", async () => {
    const { log } = await drive(80);
    const spoken = log.filter((l) => l.action.type === "speak").map((l) => (l.action as Extract<AnnouncerAction, { type: "speak" }>));
    const texts = spoken.map((s) => s.text);

    // Karla Caves sit north of the westbound road → on the right.
    const karla = texts.find((t) => t.includes("Karla Caves"));
    expect(karla).toMatch(/right/);
    // Bhaja Caves sit south of it → on the left.
    const bhaja = texts.find((t) => t.includes("Bhaja Caves"));
    expect(bhaja).toMatch(/left/);
    // Lohagad Fort is about 5 km from the road, outside the 4 km corridor: not announced.
    expect(texts.some((t) => t.includes("Lohagad"))).toBe(false);
    // Every spoken text carries direction, distance, name and a famous-for line.
    for (const t of texts) expect(t).toMatch(/^(Straight ahead|Ahead on your (left|right)|On your (left|right)), .+: .+\. .+/);
    // Low-score roadside places are never announced while driving.
    expect(texts.some((t) => t.includes("Chikki"))).toBe(false);
    // Nothing twice.
    const ids = spoken.map((s) => s.candidate.place.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Driving mode was detected before the first announcement.
    expect(log[0].mode).toBe("driving");
  });

  it("offers the Lonavala town places as a cluster rather than one by one", async () => {
    const { log } = await drive(80);
    const clusters = log.filter((l) => l.action.type === "cluster");
    expect(clusters.length).toBeGreaterThanOrEqual(1);
    const c = clusters[0].action as Extract<AnnouncerAction, { type: "cluster" }>;
    expect(c.text).toMatch(/^Several places/);
    const names = c.cluster.members.map((m) => m.place.name);
    expect(names).toEqual(expect.arrayContaining(["Lonavala Lake", "Ryewood Park", "Celebrity Wax Museum"]));
    // None of them is also spoken individually afterwards.
    const spokenLater = log.filter((l) => l.action.type === "speak" && l.at > clusters[0].at).map((l) => (l.action as Extract<AnnouncerAction, { type: "speak" }>).candidate.place.name);
    expect(spokenLater).not.toEqual(expect.arrayContaining(names));
  });

  it("keeps a 20 s gap between spoken announcements", async () => {
    const { log } = await drive(80);
    const times = log.filter((l) => l.action.type !== "nearby").map((l) => l.at);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(20_000);
  });

  it("works without a device heading (derived from the track)", async () => {
    const { log } = await drive(80, { deviceHeading: false });
    const texts = log.filter((l) => l.action.type === "speak").map((l) => (l.action as Extract<AnnouncerAction, { type: "speak" }>).text);
    expect(texts.find((t) => t.includes("Karla Caves"))).toMatch(/right/);
  });
});

describe("stopping at Lonavala", () => {
  it("switches to stopped after 20 s and opens Nearby once with everything within 2 km", async () => {
    const engine = new GuideEngine(samplePlaceSource, DEFAULT_SETTINGS);
    const toLonavala = routeToFixes(route.slice(0, 8), { speedKmh: 60 });
    for (const f of toLonavala) await engine.tick(f, { busy: false, paused: false });
    const last = toLonavala[toLonavala.length - 1];
    const still = stationaryFixes(last, 30, last.at + 1000, last.headingDeg);
    const nearby: AnnouncerAction[] = [];
    for (const f of still) {
      const r = await engine.tick(f, { busy: false, paused: false });
      nearby.push(...r.actions.filter((a) => a.type === "nearby"));
    }
    expect(engine.mode).toBe("stopped");
    expect(nearby).toHaveLength(1);
    const names = (nearby[0] as Extract<AnnouncerAction, { type: "nearby" }>).candidates.map((c) => c.place.name);
    expect(names).toEqual(expect.arrayContaining(["Lonavala Lake", "Maganlal Chikki", "Ryewood Park"]));
    expect(names).not.toContain("Karla Caves");
  });
});
