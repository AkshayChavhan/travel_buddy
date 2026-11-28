import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  buildBoxQuery, buildClassQuery, categoryFromClasses, fetchEntities, fetchLabels, fetchWikidataBox, parseBoxResponse, parseClassResponse, parseEntities,
  resolveClasses, type EntitiesResponse, type SparqlResponse,
} from "@/server/sources/wikidata";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../fixtures/wikidata/${f}`, import.meta.url), "utf8"));
const box = read("box-lonavala.json") as SparqlResponse;
const ents = read("entities-karla-bhaja.json") as EntitiesResponse;
const labels = read("labels.json") as EntitiesResponse;
const bbox = { south: 18.6, west: 73.3, north: 18.85, east: 73.65 };

// The whitelist classes themselves resolve to themselves; that is what the
// class query answers for the recorded fixture (its items carry whitelist ids).
const classFixture: SparqlResponse = {
  results: {
    bindings: ["Q1785071", "Q57821", "Q35509", "Q1370598", "Q34038", "Q12323", "Q131681", "Q23397", "Q133056", "Q2393184"].map((q) => ({
      cls: { value: `http://www.wikidata.org/entity/${q}` }, w: { value: `http://www.wikidata.org/entity/${q}` },
    })),
  },
};

describe("queries", () => {
  it("box query uses lon lat order in WKT corners and only direct classes (no subclass chains)", () => {
    const q = buildBoxQuery(bbox);
    expect(q).toContain('"Point(73.3 18.6)"');
    expect(q).toContain('"Point(73.65 18.85)"');
    expect(q).toContain("?item wdt:P31 ?instance");
    expect(q).not.toContain("P279*");
  });
  it("class query checks the given ids against the whitelist through subclass chains", () => {
    const q = buildClassQuery(["Q1", "Q2"]);
    expect(q).toContain("VALUES ?cls { wd:Q1 wd:Q2 }");
    expect(q).toContain("wd:Q1785071");
    expect(q).toContain("?cls wdt:P279* ?w");
  });
  it("parseClassResponse maps class → whitelist ids", () => {
    expect(parseClassResponse(classFixture).Q1785071).toEqual(["Q1785071"]);
  });
});

describe("parseBoxResponse", () => {
  const items = parseBoxResponse(box);
  it("folds one row per class into one item with all its classes", () => {
    const lohagad = items.find((i) => i.qid === "Q6667935")!;
    expect(lohagad.label).toBe("Lohagad");
    expect(lohagad.instances.sort()).toEqual(["Q1785071", "Q57821"]);
    expect(lohagad.sitelinks).toBe(13);
    expect(lohagad.lat).toBeCloseTo(18.7098, 3);
    expect(lohagad.image).toMatch(/\.(jpg|JPG|png)$/);
  });
  it("drops items with no English label", () => {
    expect(items.find((i) => i.qid === "Q19805931")).toBeUndefined();
  });
  it("maps classes to app categories by whitelist order", () => {
    expect(categoryFromClasses(["Q57821", "Q1785071"])).toBe("fort");
    expect(categoryFromClasses(["Q131681", "Q23397"])).toBe("lake");
    expect(categoryFromClasses(["Q2393184"])).toBe("viewpoint");
    expect(categoryFromClasses(["Qxyz"])).toBe("other");
  });
});

describe("parseEntities", () => {
  const [karla, bhaja] = parseEntities(ents).sort((a, b) => a.qid.localeCompare(b.qid));
  it("reads labels in several languages, description, classes, heritage and image", () => {
    expect(karla.qid).toBe("Q6372431");
    expect(karla.labels.en).toBe("Karla Caves");
    expect(karla.labels.hi).toBe("कार्ले की गुफाएँ");
    expect(karla.description).toBe("cave complex in Karla, India");
    expect(karla.instanceOf).toEqual(expect.arrayContaining(["Q35509"]));
    expect(karla.heritage).toEqual(["Q17047513"]);
    expect(karla.image).toMatch(/KARLA/);
    expect(karla.coords?.lat).toBeCloseTo(18.7833, 3);
  });
  it("counts sitelinks and keeps the per-wiki titles", () => {
    expect(bhaja.sitelinkCount).toBe(15);
    expect(bhaja.sitelinks.enwiki).toBe("Bhaja Caves");
    expect(bhaja.sitelinks.mrwiki).toBe("भाजे लेणी");
  });
  it("handles missing claims without throwing", () => {
    expect(karla.inception).toBeUndefined();
    expect(karla.elevationM).toBeUndefined();
  });
  it("formats inception by precision", () => {
    const mk = (time: string, precision: number): EntitiesResponse => ({
      entities: { Q1: { id: "Q1", claims: { P571: [{ mainsnak: { datavalue: { value: { time, precision } } } }] } } },
    });
    expect(parseEntities(mk("+1100-00-00T00:00:00Z", 9))[0].inception).toBe("1100");
    expect(parseEntities(mk("-0100-00-00T00:00:00Z", 7))[0].inception).toBe("1 BCE century");
    expect(parseEntities(mk("+1856-04-03T00:00:00Z", 11))[0].inception).toBe("1856-04-03");
    expect(parseEntities(mk("+1920-00-00T00:00:00Z", 8))[0].inception).toBe("1920s");
  });
});

describe("fetchers", () => {
  it("fetchWikidataBox runs the box query, resolves classes once, and keeps only whitelisted items", async () => {
    const fetchFn = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain("query.wikidata.org/sparql?query=");
      const h = init?.headers as Record<string, string>;
      expect(h.Accept).toContain("sparql-results+json");
      expect(h["User-Agent"]).toContain("travel-buddy");
      return new Response(JSON.stringify(decodeURIComponent(url).includes("VALUES ?cls") ? classFixture : box), { status: 200 });
    });
    const cache = new Map<string, string[]>();
    const items = await fetchWikidataBox(bbox, { fetch: fetchFn, classCache: cache });
    expect(items.length).toBeGreaterThan(5);
    expect(items.find((i) => i.qid === "Q6667935")?.classes.sort()).toEqual(["Q1785071", "Q57821"]);
    expect(items.find((i) => i.qid === "Q7721721")).toBeUndefined(); // the school: class not whitelisted
    expect(fetchFn).toHaveBeenCalledTimes(2);
    await resolveClasses(["Q1785071"], { fetch: fetchFn, classCache: cache });
    expect(fetchFn).toHaveBeenCalledTimes(2); // cached, no extra request
  });
  it("sparql retries busy responses with backoff and gives up with the status", async () => {
    const sleeps: number[] = [];
    const fetchFn = vi.fn(async () => new Response("", { status: 504 }));
    await expect(fetchWikidataBox(bbox, { fetch: fetchFn, sleep: async (ms) => void sleeps.push(ms) })).rejects.toThrow(/504/);
    expect(sleeps).toEqual([3_000, 6_000, 12_000, 24_000]);
  });
  it("fetchEntities batches 50 ids per request", async () => {
    const fetchFn = vi.fn(async (url: string) => (url ? new Response(JSON.stringify(ents), { status: 200 }) : new Response("", { status: 400 })));
    const qids = Array.from({ length: 120 }, (_, i) => `Q${i}`);
    await fetchEntities(qids, ["en"], { fetch: fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(String(fetchFn.mock.calls[0][0])).toContain("ids=Q0|Q1|");
  });
  it("fetchLabels returns lang maps", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(labels), { status: 200 }));
    const out = await fetchLabels(["Q17047513"], ["en", "hi"], { fetch: fetchFn });
    expect(out.Q17047513.en).toBe("Monument of National Importance");
    expect(out.Q35509.hi).toBe("गुफ़ा");
  });
});
