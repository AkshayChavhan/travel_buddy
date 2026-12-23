import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { cutAtSentence, fetchExtract, fetchMonthlyViews, fetchPages, fetchSummary, parseActionPage, parseSummary } from "@/server/sources/wikipedia";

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

describe("rate limiting", () => {
  it("retries a 429 after the Retry-After delay and then succeeds", async () => {
    let calls = 0;
    const sleeps: number[] = [];
    const fetchFn = vi.fn(async () => (++calls === 1 ? new Response("", { status: 429, headers: { "Retry-After": "3" } }) : ok(summary)));
    const s = await fetchSummary("en", "Karla Caves", { fetch: fetchFn, sleep: async (ms) => void sleeps.push(ms) });
    expect(s?.title).toBe("Karla Caves");
    expect(sleeps).toEqual([3_000]);
  });
  it("gives up after four attempts and reports the status", async () => {
    const fetchFn = vi.fn(async () => new Response("", { status: 503 }));
    await expect(fetchSummary("en", "x", { fetch: fetchFn, sleep: async () => {} })).rejects.toThrow(/503/);
    expect(fetchFn).toHaveBeenCalledTimes(4);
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

describe("fetchPages (Action API, 20 titles per request)", () => {
  const batch = read("action-batch.json");
  it("maps answered pages back to the titles asked, skips missing ones, and derives monthly views", async () => {
    const urls: string[] = [];
    const fetchFn = vi.fn(async (url: string) => { urls.push(url); return ok(batch); });
    const titles = ["Karla Caves", "Bhaja Caves", "Lohagad", "Shaniwar Wada", "Aga Khan Palace", "No Such Article Xyz"];
    const pages = await fetchPages("en", titles, { fetch: fetchFn });
    expect(urls).toHaveLength(1);
    const u = new URL(urls[0]);
    expect(u.searchParams.get("titles")).toBe(titles.join("|"));
    expect(u.searchParams.get("prop")).toContain("pageviews");
    expect(u.searchParams.get("exintro")).toBe("1");
    expect([...pages.keys()].sort()).toEqual(["Aga Khan Palace", "Bhaja Caves", "Karla Caves", "Lohagad", "Shaniwar Wada"]);
    const karla = pages.get("Karla Caves")!;
    expect(karla).toMatchObject({ wikibaseItem: "Q6372431", description: "Ancient Buddhist caves in India", lang: "en" });
    expect(karla.extract.startsWith("The Karla Caves")).toBe(true);
    expect(karla.thumbnail).toMatch(/^https:\/\/[^?]+$/);
    expect(karla.coordinates?.lat).toBeCloseTo(18.7833, 3);
    expect(karla.monthlyViews).toBeGreaterThan(1_000);
    expect(karla.url).toBe("https://en.wikipedia.org/wiki/Karla_Caves");
  });
  it("follows redirects and normalisation, pages through continue, and chunks by 20", async () => {
    const page1 = { continue: { excontinue: "1" }, query: { normalized: [{ from: "karla caves", to: "Karla caves" }], redirects: [{ from: "Karla caves", to: "Karla Caves" }], pages: [{ title: "Karla Caves", pageid: 1, description: "d", pageviews: { "2026-12-01": 10, "2026-12-02": null } }] } };
    const page2 = { query: { pages: [{ title: "Karla Caves", pageid: 1, extract: "The caves." }] } };
    let n = 0;
    const fetchFn = vi.fn(async () => ok(n++ === 0 ? page1 : page2));
    const pages = await fetchPages("en", ["karla caves"], { fetch: fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(pages.get("karla caves")).toMatchObject({ title: "Karla Caves", extract: "The caves.", description: "d", monthlyViews: 300 });

    const many = Array.from({ length: 45 }, (_, i) => `T${i}`);
    const calls: string[] = [];
    const f2 = vi.fn(async (url: string) => { calls.push(url); return ok({ query: { pages: [] } }); });
    await fetchPages("en", many, { fetch: f2 });
    expect(calls).toHaveLength(3);
    expect(new URL(calls[0]).searchParams.get("titles")!.split("|")).toHaveLength(20);
    expect(new URL(calls[2]).searchParams.get("titles")!.split("|")).toHaveLength(5);
  });
  it("drops disambiguation pages", () => {
    expect(parseActionPage("en", { title: "X", extract: "X may refer to", pageprops: { disambiguation: "" } })).toBeNull();
    expect(parseActionPage("en", { title: "X", missing: true })).toBeNull();
  });
});
