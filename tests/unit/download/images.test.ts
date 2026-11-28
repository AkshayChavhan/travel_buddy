import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { imagesToWarm, warmImages } from "@/lib/download/images";
import type { Place } from "@/lib/domain/place";

const places = (JSON.parse(readFileSync(new URL("../../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { places: Place[] }).places;

describe("image warming", () => {
  it("picks the first photo of important places, best first, capped", () => {
    const urls = imagesToWarm(places, 40, 10);
    expect(urls).toHaveLength(10);
    expect(urls[0]).toContain("Karla");
    expect(new Set(urls).size).toBe(10);
    expect(imagesToWarm(places, 100)).toHaveLength(0);
  });
  it("fetches with no-cors, a few at a time, counting successes and ignoring failures", async () => {
    let inFlight = 0;
    let peak = 0;
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
      expect(init?.mode).toBe("no-cors");
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, 2));
      inFlight--;
      if (url.endsWith("bad")) throw new Error("offline");
      return new Response("", { status: 200 });
    });
    const r = await warmImages(["a", "b", "c", "bad", "e"], { fetch: fetchFn, concurrency: 2 });
    expect(r).toEqual({ requested: 5, ok: 4 });
    expect(peak).toBeLessThanOrEqual(2);
  });
  it("stops when aborted", async () => {
    const ac = new AbortController();
    const fetchFn = vi.fn(async () => {
      ac.abort();
      return new Response("", { status: 200 });
    });
    const r = await warmImages(["a", "b", "c"], { fetch: fetchFn, concurrency: 1, signal: ac.signal });
    expect(r.ok).toBe(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
