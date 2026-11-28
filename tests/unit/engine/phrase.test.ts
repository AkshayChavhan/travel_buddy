import { describe, expect, it } from "vitest";
import { announcementText, clusterText, directionPhrase, distancePhrase } from "@/lib/engine/phrase";
import type { Candidate } from "@/lib/engine/candidates";
import type { Place } from "@/lib/domain/place";

const mk = (over: Partial<Place> & { category: Place["category"] }, distanceM: number, relDeg: number | null): Candidate => ({
  place: {
    id: "x", packIds: [], name: "Bhimbetka", lat: 0, lng: 0, geohash: "s", en: { famousFor: "Rock paintings 30,000 years old.", teaser: "", script: "" },
    translations: { hi: { famousFor: "30,000 साल पुराने शैलचित्र।", teaser: "", script: "" } }, facts: {}, practical: {}, images: [], score: 90, sources: {}, ...over,
  },
  distanceM, bearingDeg: 0, relDeg,
});

describe("directionPhrase", () => {
  it.each([
    [0, "straight ahead"], [20, "straight ahead"], [-20, "straight ahead"],
    [45, "ahead on your right"], [-45, "ahead on your left"],
    [90, "on your right"], [-90, "on your left"],
    [150, "behind you on the right"], [-150, "behind you on the left"],
    [null, "nearby"],
  ])("%s° → %s", (deg, phrase) => expect(directionPhrase(deg as number | null)).toBe(phrase));
});

describe("distancePhrase", () => {
  it("rounds the way a person would say it", () => {
    expect(distancePhrase(120)).toBe("right here");
    expect(distancePhrase(640)).toBe("600 metres");
    expect(distancePhrase(1_460)).toBe("1500 metres");
    expect(distancePhrase(2_300)).toBe("2.5 kilometres");
    expect(distancePhrase(5_100)).toBe("5 kilometres");
    expect(distancePhrase(1_000)).toBe("1000 metres");
    expect(distancePhrase(2_100)).toBe("2 kilometres");
  });
  it("speaks miles when asked", () => {
    expect(distancePhrase(3_219, "imperial")).toBe("2 miles");
    expect(distancePhrase(1_609, "imperial")).toBe("1 mile");
  });
});

describe("announcementText", () => {
  it("driving: direction, distance, name, famous-for", () => {
    expect(announcementText(mk({ category: "unesco" }, 5_000, -80))).toBe(
      "On your left, 5 kilometres: Bhimbetka. Rock paintings 30,000 years old.",
    );
  });
  it("uses the requested language when the pack has it, else English", () => {
    expect(announcementText(mk({ category: "unesco" }, 5_000, -80), "hi")).toContain("शैलचित्र");
    expect(announcementText(mk({ category: "unesco" }, 5_000, -80), "mr")).toContain("Rock paintings");
  });
  it("right here when very close", () => {
    expect(announcementText(mk({ category: "unesco" }, 100, 0))).toMatch(/^Straight ahead, right here: /);
  });
});

describe("clusterText", () => {
  it("counts categories and averages the direction", () => {
    const cands = [
      mk({ category: "fort" }, 800, -60),
      mk({ category: "temple" }, 900, -70),
      mk({ category: "temple" }, 1_000, -80),
      mk({ category: "museum" }, 700, -50),
    ];
    expect(clusterText(cands)).toBe("Several places coming up ahead on your left: a fort, two temples and a museum. Tap to choose.");
  });
  it("says nearby when there is no heading", () => {
    expect(clusterText([mk({ category: "cave" }, 300, null), mk({ category: "cave" }, 400, null)])).toBe(
      "Several places nearby: two caves. Tap to choose.",
    );
  });
});
