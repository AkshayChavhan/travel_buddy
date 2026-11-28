import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutAtSentence, fetchExtract, fetchMonthlyViews, fetchSummary, parseSummary } from "@/server/sources/wikipedia";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../fixtures/wikipedia/${f}`, import.meta.url), "utf8"));
const summary = read("summary-karla.json");
const views = read("views-karla.json");
const extract = read("extract-karla.json");
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe("parseSummary / fetchSummary", () => {
  it("keeps the useful fields and strips tracking parameters from image URLs", () => {
    const s = parseSummary("en", summary)!;
    expect(s.title).toBe("Karla Caves");
    expect(s.wikibaseItem).toBe("Q6372431");
    expect(s.description).toBe("Ancient Buddhist caves in India");
    expect(s.extract.startsWith("The Karla Caves")).toBe(true);
    expect(s.thumbnail).toMatch(/^https:\/\/[^?]+\.jpg$/);
    expect(s.thumbnail).toContain("330px");
    expect(s.coordinates?.lat).toBeCloseTo(18.7833, 3);
    expect(s.url).toContain("wikipedia.org/wiki/Karla_Caves");
  });
  it("returns null for disambiguation pages and 404s", async () => {
    expect(parseSummary("en", { ...summary, type: "disambiguation" })).toBeNull();
    const fetchFn = vi.fn(async () => new Response("", { status: 404 }));
    expect(await fetchSummary("hi", "nope", { fetch: fetchFn })).toBeNull();
  });
  it("encodes spaces as underscores in the title", async () => {
    const fetchFn = vi.fn(async (url: string) => {
      expect(url).toContain("/page/summary/Karla_Caves");
      return ok(summary);
    });
    await fetchSummary("en", "Karla Caves", { fetch: fetchFn });
  });
});

describe("fetchMonthlyViews", () => {
  it("averages complete months and skips the partial current one", async () => {
    const fetchFn = vi.fn(async (url: string) => {
      expect(url).toContain("/monthly/2026080100/2026110100");
      return ok(views);
    });
    const v = await fetchMonthlyViews("en", "Karla Caves", 3, { fetch: fetchFn, now: () => new Date(Date.UTC(2026, 10, 28)) });
    expect(v).toBe(Math.round((3201 + 3430) / 2)); // 202611 (89 views) is partial and skipped
  });
  it("returns null when there is no data", async () => {
    const fetchFn = vi.fn(async () => new Response("", { status: 404 }));
    expect(await fetchMonthlyViews("en", "x", 3, { fetch: fetchFn })).toBeNull();
  });
});

describe("fetchExtract / cutAtSentence", () => {
  it("returns plain text cut at a sentence boundary", async () => {
    const fetchFn = vi.fn(async () => ok(extract));
    const t = (await fetchExtract("en", "Karla Caves", 500, { fetch: fetchFn }))!;
    expect(t.length).toBeLessThanOrEqual(500);
    expect(t.endsWith(".")).toBe(true);
    expect(t.startsWith("The Karla Caves")).toBe(true);
  });
  it("cutAtSentence handles short text and Devanagari full stops", () => {
    expect(cutAtSentence("Short.", 100)).toBe("Short.");
    expect(cutAtSentence("पहला वाक्य। दूसरा वाक्य। तीसरा", 20)).toBe("पहला वाक्य।");
  });
});
