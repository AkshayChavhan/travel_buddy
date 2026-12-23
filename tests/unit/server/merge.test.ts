import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPlaces, categoryFor, matchCandidates, namesMatch, score, splitSentences, templateNarration, type MergeInput } from "@/server/pipeline/merge";
import { parseOverpass, type OverpassResponse } from "@/server/sources/overpass";
import { parseBoxResponse, parseEntities, type EntitiesResponse, type SparqlResponse } from "@/server/sources/wikidata";
import { parseSummary } from "@/server/sources/wikipedia";

const read = (d: string, f: string) => JSON.parse(readFileSync(new URL(`../../fixtures/${d}/${f}`, import.meta.url), "utf8"));
const osm = parseOverpass(read("overpass", "lonavala.json") as OverpassResponse);
// The fixture's items carry whitelist class ids directly, so instances double as matched classes here.
const wdItems = parseBoxResponse(read("wikidata", "box-lonavala.json") as SparqlResponse).map(({ instances, ...r }) => ({ ...r, classes: instances }));
const entities = Object.fromEntries(parseEntities(read("wikidata", "entities-karla-bhaja.json") as EntitiesResponse).map((e) => [e.qid, e]));
const labels = Object.fromEntries(Object.entries((read("wikidata", "labels.json") as EntitiesResponse).entities).map(([q, e]) => [q, Object.fromEntries(Object.entries(e.labels ?? {}).map(([l, v]) => [l, v.value]))]));
const karlaSummary = parseSummary("en", read("wikipedia", "summary-karla.json"))!;
const input: MergeInput = {
  packId: "test", osm, wdItems, entities, labels,
  summaries: { "en:Karla Caves": karlaSummary },
  views: { "en:Karla Caves": 3300 },
  extracts: { "en:Karla Caves": read("wikipedia", "extract-karla.json").query.pages[0].extract },
};

describe("namesMatch", () => {
  it("ignores type words and script noise", () => {
    expect(namesMatch("Lohagad Fort", "Lohagad")).toBe(true);
    expect(namesMatch("Bhaje Caves", "Bhaja Caves")).toBe(false); // different spelling: needs the qid
    expect(namesMatch("Karla Caves", "Karla Caves")).toBe(true);
    expect(namesMatch("Tiger Point", "Lion Point")).toBe(false);
  });
});

describe("matchCandidates", () => {
  const cands = matchCandidates(osm, wdItems);
  it("joins by Wikidata id when OSM has it", () => {
    const bhaja = cands.find((c) => c.qid === "Q854709")!;
    expect(bhaja.osm?.osmId).toBe("way/41393392");
    expect(bhaja.wd?.label).toBe("Bhaja Caves");
    expect(bhaja.name).toBe("Bhaja Caves"); // Wikidata label wins over OSM's "Bhaje Caves"
  });
  it("joins by name and distance when OSM has no id", () => {
    const lohagad = cands.find((c) => c.qid === "Q6667935")!;
    expect(lohagad.osm?.name).toBe("Lohagad Fort");
  });
  it("folds the two OSM Karla nodes and the Wikidata item into one", () => {
    expect(cands.filter((c) => /karla/i.test(c.name))).toHaveLength(1);
    expect(cands.find((c) => c.qid === "Q6372431")!.osm).toBeDefined();
  });
  it("keeps Wikidata-only places", () => {
    expect(cands.find((c) => c.qid === "Q38752")?.name).toBe("Kune Falls");
  });
});

describe("categoryFor and score", () => {
  const cands = matchCandidates(osm, wdItems);
  it("uses Wikidata classes first, then OSM tags", () => {
    expect(categoryFor(cands.find((c) => c.qid === "Q6667935")!)).toBe("fort");
    expect(categoryFor(cands.find((c) => c.osm?.osmId === "node/5350797071")!)).toBe("waterfall");
    expect(categoryFor(cands.find((c) => c.qid === "Q6372431")!, entities.Q6372431)).toBe("cave");
  });
  it("ranks a heritage cave with an article above an unlinked viewpoint", () => {
    const karla = cands.find((c) => c.qid === "Q6372431")!;
    const tiger = cands.find((c) => c.osm?.osmId === "node/7251607939")!;
    const sk = score(karla, "cave", entities.Q6372431, 3300, true, true);
    const st = score(tiger, "viewpoint", undefined, null, false, false);
    expect(sk).toBeGreaterThan(60);
    expect(st).toBeLessThan(20);
  });
});

describe("templateNarration", () => {
  it("builds famous-for from the description and heritage label", () => {
    const c = matchCandidates(osm, wdItems).find((x) => x.qid === "Q6372431")!;
    const n = templateNarration(c, "cave", entities.Q6372431, labels, karlaSummary, input.extracts["en:Karla Caves"]);
    expect(n.famousFor).toBe("Ancient Buddhist caves in India, a Monument of National Importance.");
    expect(n.teaser.split(". ").length).toBeLessThanOrEqual(3);
    expect(n.script.length).toBeGreaterThan(n.teaser.length);
  });
  it("does not repeat a year the description already contains, and keeps Hindi free of English connectors", () => {
    const c = matchCandidates(osm, wdItems).find((x) => x.qid === "Q6372431")!;
    const e = { ...entities.Q6372431, inception: "1892" };
    const s = { ...karlaSummary, description: "Building in Pune, built 1892" };
    expect(templateNarration(c, "cave", e, labels, s).famousFor).toBe("Building in Pune, built 1892, a Monument of National Importance.");
    const hi = templateNarration(c, "cave", entities.Q6372431, labels, { ...karlaSummary, description: "भारत में गुफा परिसर" }, undefined, "hi").famousFor;
    expect(hi).toBe("भारत में गुफा परिसर, राष्ट्रीय महत्व का स्मारक।");
  });
  it("does not repeat the year when the inception is a full Wikidata timestamp", () => {
    const c = matchCandidates(osm, wdItems).find((x) => x.qid === "Q6372431")!;
    const e = { ...entities.Q6372431, inception: "+1892-01-01T00:00:00Z" };
    const s = { ...karlaSummary, description: "Building in Pune, India, built 1892" };
    expect(templateNarration(c, "palace", e, labels, s).famousFor).toBe("Building in Pune, India, built 1892, a Monument of National Importance.");
    expect(templateNarration(c, "palace", { ...e, inception: "-0200-01-01T00:00:00Z" }, labels, { ...karlaSummary, description: "Rock-cut caves" }).famousFor).toContain("from 200 BCE");
  });
  it("never ends a teaser mid-number or after an abbreviation", () => {
    const c = matchCandidates(osm, wdItems).find((x) => x.qid === "Q6372431")!;
    const s = { ...karlaSummary, extract: "The Karla Caves are a complex of caves at Karli near Lonavala. It is just 10. 9 Kilometers away from Lonavala. Other caves are nearby." };
    expect(templateNarration(c, "cave", entities.Q6372431, labels, s).teaser).toBe("The Karla Caves are a complex of caves at Karli near Lonavala. It is just 10. 9 Kilometers away from Lonavala.");
  });
  it("falls back to the class label without Wikipedia", () => {
    const c = matchCandidates(osm, wdItems).find((x) => x.qid === "Q38752")!;
    expect(templateNarration(c, "waterfall", undefined, labels).famousFor).toBe("Waterfall.");
  });
});

describe("buildPlaces", () => {
  const places = buildPlaces(input);
  it("produces valid, scored, geohashed places sorted by score", () => {
    expect(places.length).toBeGreaterThan(10);
    expect(places[0].id).toBe("wd:Q6372431");
    expect(places[0].geohash).toHaveLength(7);
    expect(places[0].images[0]).toContain("Karla_caves_Chaitya.jpg");
    expect(places[0].facts.heritage).toEqual(["Monument of National Importance"]);
    expect(places[0].localName).toBe("कार्ले की गुफाएँ");
    expect(places[0].sources).toMatchObject({ wikidata: "Q6372431", osm: expect.stringMatching(/^node\//) });
    for (let i = 1; i < places.length; i++) expect(places[i - 1].score).toBeGreaterThanOrEqual(places[i].score);
  });
  it("gives OSM-only places an osm id and the template text", () => {
    const tiger = places.find((p) => p.name === "Tiger Point")!;
    expect(tiger.id).toBe("osm:node7251607939");
    expect(tiger.category).toBe("viewpoint");
    expect(tiger.en.famousFor).toBe("Viewpoint.");
  });
});

describe("splitSentences", () => {
  it("keeps decimals, stray-space decimals, abbreviations and initials inside a sentence", () => {
    expect(splitSentences("It is 3.5 km away. The fort is on Mt. Lohagad near St. Mary's church. Built approx. 1700 by Dr. Rao. Done")).toEqual([
      "It is 3.5 km away.",
      "The fort is on Mt. Lohagad near St. Mary's church.",
      "Built approx. 1700 by Dr. Rao.",
      "Done",
    ]);
    expect(splitSentences("It is just 10. 9 Kilometers away. Next one.")).toEqual(["It is just 10. 9 Kilometers away.", "Next one."]);
    expect(splitSentences("यह एक किला है। यह पुराना है।")).toEqual(["यह एक किला है।", "यह पुराना है।"]);
    expect(splitSentences("Really? Yes! Fine.")).toEqual(["Really?", "Yes!", "Fine."]);
  });
});
