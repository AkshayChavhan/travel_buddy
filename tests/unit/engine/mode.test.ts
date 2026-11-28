import { describe, expect, it } from "vitest";
import { initialModeState, nextMode, suggestMode, type ModeState } from "@/lib/engine/mode";

const kmh = (v: number) => v / 3.6;

// Feed a constant speed for `ms` milliseconds in 1 s steps.
function run(state: ModeState, speedKmh: number, ms: number, start = 0): ModeState {
  let s = state;
  for (let t = start; t <= start + ms; t += 1000) s = nextMode(s, kmh(speedKmh), t);
  return s;
}

describe("suggestMode", () => {
  it("maps speeds to modes with a dead band between 8 and 20 km/h", () => {
    expect(suggestMode(kmh(0.5))).toBe("stopped");
    expect(suggestMode(kmh(4))).toBe("walking");
    expect(suggestMode(kmh(12))).toBeNull();
    expect(suggestMode(kmh(60))).toBe("driving");
  });
});

describe("nextMode hysteresis", () => {
  it("starts stopped and becomes driving only after 10 s at speed", () => {
    let s = initialModeState();
    s = run(s, 60, 5_000);
    expect(s.mode).toBe("stopped");
    expect(s.candidate).toBe("driving");
    s = run(s, 60, 6_000, 6_000);
    expect(s.mode).toBe("driving");
  });

  it("a 15 s red light does not end driving mode", () => {
    let s = run(initialModeState(), 60, 12_000);
    expect(s.mode).toBe("driving");
    s = run(s, 0, 15_000, 13_000);
    expect(s.mode).toBe("driving");
    s = run(s, 60, 2_000, 29_000);
    expect(s.candidate).toBeNull();
  });

  it("a 25 s stop does end driving mode", () => {
    let s = run(initialModeState(), 60, 12_000);
    s = run(s, 0, 25_000, 13_000);
    expect(s.mode).toBe("stopped");
  });

  it("the dead band keeps whatever mode was current", () => {
    const driving = run(initialModeState(), 60, 12_000);
    expect(run(driving, 12, 60_000, 13_000).mode).toBe("driving");
    const walking = run(initialModeState(), 4, 6_000);
    expect(walking.mode).toBe("walking");
    expect(run(walking, 12, 60_000, 7_000).mode).toBe("walking");
  });

  it("a brief blip towards another mode is forgotten", () => {
    let s = run(initialModeState(), 60, 12_000);
    s = nextMode(s, kmh(0), 13_000); // one slow sample
    expect(s.candidate).toBe("stopped");
    s = nextMode(s, kmh(60), 14_000); // back to speed
    expect(s.candidate).toBeNull();
    expect(s.mode).toBe("driving");
  });
});
