import { describe, expect, it } from "vitest";
import { initialAnnouncerState, planAnnouncements, type AnnouncerInput } from "@/lib/engine/announcer";
import { destination, geohash } from "@/lib/engine/geo";
import type { Candidate } from "@/lib/engine/candidates";
import type { Place } from "@/lib/domain/place";

const me = { lat: 18.75, lng: 73.4 };
let n = 0;
const cand = (p: { lat: number; lng: number }, score: number, distanceM: number, relDeg = -60): Candidate => {
  const place: Place = {
    id: `p${n++}`, packIds: [], name: `P${n}`, lat: p.lat, lng: p.lng, geohash: geohash(p), category: "fort",
    en: { famousFor: `famous ${n}`, teaser: "", script: "" }, translations: {}, facts: {}, practical: {}, images: [], score, sources: {},
  };
  return { place, distanceM, bearingDeg: 0, relDeg };
};
const base = (over: Partial<AnnouncerInput> = {}): AnnouncerInput => ({
  now: 0, mode: "driving", candidates: [], busy: false, paused: false, onPause: "hold", language: "en", units: "metric", ...over,
});

describe("planAnnouncements", () => {
  it("speaks the top candidate once, then never again this trip", () => {
    const a = cand(destination(me, 0, 3_000), 90, 3_000);
    let r = planAnnouncements(initialAnnouncerState(), base({ candidates: [a] }));
    expect(r.actions).toHaveLength(1);
    expect(r.actions[0]).toMatchObject({ type: "speak", text: expect.stringContaining("P1") });
    r = planAnnouncements(r.state, base({ candidates: [a], now: 60_000 }));
    expect(r.actions).toHaveLength(0);
  });

  it("respects the driving cooldown and the busy flag", () => {
    const a = cand(destination(me, 0, 3_000), 90, 3_000);
    const b = cand(destination(me, 0, 6_000), 80, 6_000);
    let r = planAnnouncements(initialAnnouncerState(), base({ candidates: [a, b] }));
    expect(r.actions[0]).toMatchObject({ type: "speak", candidate: a });
    r = planAnnouncements(r.state, base({ candidates: [b], now: 10_000 }));
    expect(r.actions).toHaveLength(0); // within 20 s cooldown
    r = planAnnouncements(r.state, base({ candidates: [b], now: 21_000, busy: true }));
    expect(r.actions).toHaveLength(0); // still speaking
    r = planAnnouncements(r.state, base({ candidates: [b], now: 22_000 }));
    expect(r.actions[0]).toMatchObject({ type: "speak", candidate: b });
  });

  it("offers a cluster instead of three separate announcements when they are near", () => {
    const p = destination(me, 0, 1_000);
    const trio = [cand(p, 70, 1_000), cand(destination(p, 90, 300), 60, 1_050), cand(destination(p, 0, 300), 50, 1_300)];
    const r = planAnnouncements(initialAnnouncerState(), base({ candidates: trio }));
    expect(r.actions).toHaveLength(1);
    expect(r.actions[0].type).toBe("cluster");
    expect(r.actions[0]).toMatchObject({ text: expect.stringContaining("Several places") });
    expect([...r.state.announced]).toHaveLength(3);
  });

  it("a cluster still far away waits; a single nearer place is spoken first", () => {
    const far = destination(me, 0, 5_000);
    const trio = [cand(far, 70, 5_000), cand(destination(far, 90, 300), 60, 5_050), cand(destination(far, 0, 300), 50, 5_300)];
    const single = cand(destination(me, 30, 2_000), 40, 2_000);
    const r = planAnnouncements(initialAnnouncerState(), base({ candidates: [...trio, single] }));
    expect(r.actions[0]).toMatchObject({ type: "speak", candidate: single });
  });

  it("stopped mode opens Nearby once per stop and does not speak", () => {
    const a = cand(destination(me, 0, 500), 90, 500, null as unknown as number);
    let r = planAnnouncements(initialAnnouncerState(), base({ mode: "stopped", candidates: [a] }));
    expect(r.actions).toEqual([{ type: "nearby", candidates: [a] }]);
    r = planAnnouncements(r.state, base({ mode: "stopped", candidates: [a], now: 5_000 }));
    expect(r.actions).toHaveLength(0);
    r = planAnnouncements(r.state, base({ mode: "driving", candidates: [], now: 60_000 }));
    r = planAnnouncements(r.state, base({ mode: "stopped", candidates: [a], now: 120_000 }));
    expect(r.actions[0].type).toBe("nearby"); // new stop, opens again
  });

  it("holds places seen while paused and offers them on resume", () => {
    const a = cand(destination(me, 0, 3_000), 90, 3_000);
    const b = cand(destination(me, 10, 3_200), 80, 3_200);
    let r = planAnnouncements(initialAnnouncerState(), base({ candidates: [a], paused: true }));
    expect(r.actions).toHaveLength(0);
    r = planAnnouncements(r.state, base({ candidates: [b], paused: true, now: 5_000 }));
    expect(r.state.held.size).toBe(2);
    r = planAnnouncements(r.state, base({ candidates: [], now: 10_000 }));
    expect(r.actions[0]).toMatchObject({ type: "speak", candidate: a }); // highest score of the held
    expect(r.state.held.size).toBe(0);
  });

  it("drops places seen while paused when onPause is drop", () => {
    const a = cand(destination(me, 0, 3_000), 90, 3_000);
    let r = planAnnouncements(initialAnnouncerState(), base({ candidates: [a], paused: true, onPause: "drop" }));
    r = planAnnouncements(r.state, base({ candidates: [], now: 10_000, onPause: "drop" }));
    expect(r.actions).toHaveLength(0);
  });
});
