import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { geocode, parseNominatim } from "@/lib/download/geocode";
import { estimatePlaces, REGION_PRESETS } from "@/lib/download/regions";

const rows = JSON.parse(readFileSync(new URL("../../fixtures/nominatim/lonavala.json", import.meta.url), "utf8"));

describe("geocode", () => {
  it("parses Nominatim v2 rows into hits with a [west, south, east, north] box", () => {
    const hits = parseNominatim(rows);
    const town = hits.find((h) => h.kind === "town")!;
    expect(town.lat).toBeCloseTo(18.7549, 3);
    expect(town.lng).toBeCloseTo(73.4017, 3);
    expect(town.bbox).toEqual([73.3616729, 18.7148563, 73.4416729, 18.7948563]);
    expect(town.name.startsWith("Lonavala")).toBe(true);
  });
  it("skips short queries and tolerates server errors", async () => {
    const fetchFn = vi.fn(async () => new Response("", { status: 502 }));
    expect(await geocode("L", fetchFn)).toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(await geocode("Lonavala", fetchFn)).toEqual([]);
  });
});

describe("region presets", () => {
  it("every preset is a valid box under the server's size limit", () => {
    for (const r of REGION_PRESETS) {
      const [w, s, e, n] = r.bbox;
      expect(e).toBeGreaterThan(w);
      expect(n).toBeGreaterThan(s);
      expect((e - w) * (n - s)).toBeLessThan(9);
    }
    expect(estimatePlaces([73.25, 18.55, 73.7, 18.9])).toBeGreaterThan(50);
  });
});
