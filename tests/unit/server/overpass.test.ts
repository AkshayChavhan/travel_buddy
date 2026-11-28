import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { buildOverpassQuery, fetchOverpass, parseOverpass, type OverpassResponse } from "@/server/sources/overpass";

const fixture = JSON.parse(readFileSync(new URL("../../fixtures/overpass/lonavala.json", import.meta.url), "utf8")) as OverpassResponse;
const bbox = { south: 18.6, west: 73.3, north: 18.85, east: 73.65 };

describe("buildOverpassQuery", () => {
  it("asks for JSON, unions the selectors over the bbox, and wants centers", () => {
    const q = buildOverpassQuery(bbox, 42);
    expect(q.startsWith("[out:json][timeout:42];")).toBe(true);
    expect(q).toContain('nwr["historic"]["name"](18.6,73.3,18.85,73.65);');
    expect(q.trim().endsWith("out center tags;")).toBe(true);
    expect((q.match(/\(18\.6,73\.3,18\.85,73\.65\)/g) ?? []).length).toBeGreaterThan(10);
  });
});

describe("parseOverpass", () => {
  const places = parseOverpass(fixture);
  it("keeps only named elements and locates ways/relations by center", () => {
    expect(places.length).toBe(fixture.elements.filter((e) => e.tags?.name).length);
    const bhaja = places.find((p) => p.osmId === "way/41393392")!;
    expect(bhaja.name).toBe("Bhaje Caves");
    expect(bhaja.lat).toBeCloseTo(18.729, 2);
    expect(bhaja.wikidata).toBe("Q854709");
    expect(bhaja.wikipedia).toEqual({ lang: "en", title: "Bhaja Caves" });
    expect(bhaja.kind).toBe("tourism=attraction");
  });
  it("prefers name:en and keeps the local script name", () => {
    const varad = places.find((p) => p.osmId === "node/8589563847")!;
    expect(varad.name).toBe("Varadvinayak Ashtavinayak Temple");
    expect(varad.names.local ?? varad.names.mr).toMatch(/वरदविनायक/);
  });
  it("classifies each element by its qualifying tag", () => {
    const kinds = new Set(places.map((p) => p.kind));
    expect(kinds).toContain("historic=fort");
    expect(kinds).toContain("waterway=waterfall");
    expect(kinds).toContain("natural=water");
  });
});

describe("fetchOverpass", () => {
  it("sends a User-Agent, rotates endpoints with backoff, and returns the first OK body", async () => {
    const calls: string[] = [];
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(url);
      expect((init?.headers as Record<string, string>)["User-Agent"]).toContain("travel-buddy");
      if (calls.length < 3) return new Response("busy", { status: 504 });
      return new Response(JSON.stringify(fixture), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const sleeps: number[] = [];
    const res = await fetchOverpass(bbox, { fetch: fetchFn, endpoints: ["a", "b"], maxAttemptsPerEndpoint: 2, sleep: async (ms) => void sleeps.push(ms) });
    expect(res.elements.length).toBe(fixture.elements.length);
    expect(calls).toEqual(["a", "a", "b"]);
    expect(sleeps).toEqual([2_000, 4_000]);
  });
  it("gives up with a clear error when every endpoint fails, and does not retry a 400", async () => {
    const fetchFn = vi.fn(async () => new Response("x", { status: 502 }));
    await expect(fetchOverpass(bbox, { fetch: fetchFn, endpoints: ["a"], maxAttemptsPerEndpoint: 2, sleep: async () => {} })).rejects.toThrow(/unavailable/);
    const bad = vi.fn(async () => new Response("syntax", { status: 400 }));
    await expect(fetchOverpass(bbox, { fetch: bad, endpoints: ["a", "b"], sleep: async () => {} })).rejects.toThrow(/rejected/);
    expect(bad).toHaveBeenCalledTimes(1);
  });
});
