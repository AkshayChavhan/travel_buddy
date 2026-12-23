// Turns raw OSM elements, Wikidata items/entities and Wikipedia summaries into
// Place records: matched, de-duplicated, categorised, scored and described
// (PLAN 4.2, 4.3, 4.4 template step).

import { PlaceSchema, type Category, type Place } from "@/lib/domain/place";
import { distanceM, geohash } from "@/lib/engine/geo";
import type { RawOsmPlace } from "../sources/overpass";
import { categoryFromClasses, type WdBoxItem, type WdEntity } from "../sources/wikidata";
import type { WpSummary } from "../sources/wikipedia";

export type MergeInput = {
  packId: string;
  osm: RawOsmPlace[];
  wdItems: WdBoxItem[];
  entities: Record<string, WdEntity>; // by qid
  labels: Record<string, Record<string, string>>; // qid → lang → label
  summaries: Record<string, WpSummary>; // key `${lang}:${title}`
  views: Record<string, number>; // key `${lang}:${title}` → monthly views
  extracts: Record<string, string>; // key `${lang}:${title}` → plain text body
};

// ---- matching ----

const normalise = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/\b(fort|caves?|temple|lake|dam|falls?|waterfall|mandir|killa|lena|leni|gufa)\b/g, "").replace(/[^a-z0-9ऀ-ॿ]+/g, " ").trim();

/** Same name after stripping type words, or one name contained in the other. */
export function namesMatch(a: string, b: string): boolean {
  const x = normalise(a);
  const y = normalise(b);
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}

const MATCH_RADIUS_M = 400;
const DEDUPE_RADIUS_M = 300;

export type Candidate = {
  qid?: string;
  osm?: RawOsmPlace;
  wd?: WdBoxItem;
  name: string;
  lat: number;
  lng: number;
};

/** Pair OSM elements with Wikidata items (by id, else by name + distance), then fold duplicates. */
export function matchCandidates(osm: RawOsmPlace[], wdItems: WdBoxItem[]): Candidate[] {
  const byQid = new Map(wdItems.map((w) => [w.qid, w]));
  const usedWd = new Set<string>();
  const out: Candidate[] = [];

  for (const o of osm) {
    let wd: WdBoxItem | undefined = o.wikidata ? byQid.get(o.wikidata) : undefined;
    if (!wd) {
      wd = wdItems.find((w) => !usedWd.has(w.qid) && distanceM(o, w) <= MATCH_RADIUS_M && namesMatch(o.name, w.label));
    }
    if (wd) usedWd.add(wd.qid);
    // Wikidata coordinates are usually the "official" point; prefer them when matched.
    out.push({ qid: wd?.qid ?? o.wikidata, osm: o, wd, name: wd?.label ?? o.name, lat: wd?.lat ?? o.lat, lng: wd?.lng ?? o.lng });
  }
  for (const w of wdItems) if (!usedWd.has(w.qid)) out.push({ qid: w.qid, wd: w, name: w.label, lat: w.lat, lng: w.lng });

  // Fold duplicates: same qid, or same name within 300 m. Keep the richer one.
  const folded: Candidate[] = [];
  for (const c of out) {
    const dup = folded.find((f) => (c.qid && f.qid === c.qid) || (distanceM(f, c) <= DEDUPE_RADIUS_M && namesMatch(f.name, c.name)));
    if (!dup) {
      folded.push(c);
      continue;
    }
    if (richness(c) > richness(dup)) folded[folded.indexOf(dup)] = { ...c, osm: c.osm ?? dup.osm, wd: c.wd ?? dup.wd, qid: c.qid ?? dup.qid };
    else Object.assign(dup, { osm: dup.osm ?? c.osm, wd: dup.wd ?? c.wd, qid: dup.qid ?? c.qid });
  }
  return folded;
}

const richness = (c: Candidate) => (c.wd ? 10 + c.wd.sitelinks : 0) + (c.osm ? 1 + Object.keys(c.osm.tags).length / 20 : 0);

// ---- categories ----

const OSM_KIND_CATEGORY: Record<string, Category> = {
  "historic=fort": "fort", "historic=castle": "fort", "historic=citadel": "fort", "historic=palace": "palace",
  "historic=monument": "monument", "historic=memorial": "memorial", "historic=ruins": "monument",
  "historic=archaeological_site": "monument", "historic=tomb": "monument", "historic=wayside_shrine": "temple",
  "tourism=museum": "museum", "tourism=gallery": "museum", "tourism=viewpoint": "viewpoint", "tourism=zoo": "wildlife",
  "tourism=aquarium": "wildlife", "tourism=theme_park": "other", "tourism=attraction": "other",
  "natural=cave_entrance": "cave", "natural=waterfall": "waterfall", "waterway=waterfall": "waterfall",
  "natural=peak": "viewpoint", "natural=water": "lake", "water=reservoir": "lake", "man_made=dam": "dam",
  "leisure=nature_reserve": "wildlife", "boundary=national_park": "park", "leisure=park": "park",
  "amenity=place_of_worship": "temple", "amenity=planetarium": "science", "amenity=science_center": "science",
};

const WORSHIP_RELIGION: Record<string, Category> = { hindu: "temple", muslim: "mosque", christian: "church", sikh: "gurudwara", buddhist: "temple", jain: "temple" };
const UNESCO_WHS = "Q9259";

export function categoryFor(c: Candidate, entity?: WdEntity): Category {
  if (entity?.heritage.includes(UNESCO_WHS)) return "unesco";
  if (c.wd) {
    const cat = categoryFromClasses(c.wd.classes) as Category;
    if (cat !== "other") return cat;
  }
  if (c.osm) {
    const rel = c.osm.tags.religion;
    if (c.osm.kind === "amenity=place_of_worship" && rel && WORSHIP_RELIGION[rel]) return WORSHIP_RELIGION[rel];
    const cat = OSM_KIND_CATEGORY[c.osm.kind];
    if (cat) return cat;
  }
  return "other";
}

// ---- scoring (PLAN 4.3) ----

const CATEGORY_WEIGHT: Record<Category, number> = {
  unesco: 1, fort: 0.9, palace: 0.9, cave: 0.9, park: 0.8, wildlife: 0.8, museum: 0.8, science: 0.8, monument: 0.7,
  waterfall: 0.7, temple: 0.6, mosque: 0.6, church: 0.6, gurudwara: 0.6, memorial: 0.6, viewpoint: 0.5, lake: 0.5,
  dam: 0.4, beach: 0.6, market: 0.4, food: 0.3, other: 0.3,
};

export function score(c: Candidate, category: Category, entity: WdEntity | undefined, views: number | null, hasArticle: boolean, hasImage: boolean): number {
  const sitelinks = entity?.sitelinkCount ?? c.wd?.sitelinks ?? 0;
  const sSite = Math.min(1, sitelinks / 40);
  const sViews = views ? Math.min(1, Math.log10(views + 1) / 5) : 0;
  const heritage = entity?.heritage.includes(UNESCO_WHS) ? 1 : (entity?.heritage.length ?? 0) > 0 ? 0.75 : 0;
  const s = 30 * sSite + 25 * sViews + 20 * heritage + 15 * CATEGORY_WEIGHT[category] + 10 * (hasArticle && hasImage ? 1 : hasArticle || hasImage ? 0.5 : 0);
  return Math.round(Math.min(100, s));
}

// ---- text (template step; the LLM polish in topic 11 may overwrite these) ----

// Sentence ends: a full stop, ?, ! or । followed by a space and a capital,
// a quote or a digit-free start. A stop followed by a digit ("10. 9 km", a
// Wikipedia artefact), by a lowercase letter ("approx. 10 km") or after a
// common abbreviation is not a sentence end (topic 11, "It is just 10.").
const ABBREVIATIONS = /\b(St|Dr|Mt|Mrs|Mr|Ms|No|approx|Rs|vs|etc|Jr|Sr|Lt|Gen|Col|Capt|Prof|Sq|Ft)$/i;
export function splitSentences(text: string): string[] {
  const flat = text.replace(/\s+/g, " ").trim();
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < flat.length; i++) {
    const ch = flat[i];
    if (ch !== "." && ch !== "!" && ch !== "?" && ch !== "।") continue;
    const next = flat[i + 1];
    const after = flat[i + 2];
    if (next === undefined) break; // end of text closes the last sentence below
    if (next !== " ") continue; // "3.5", "U.S.A", "e.g."
    if (ch === "." && after !== undefined && /[0-9a-z]/.test(after)) continue; // "10. 9 km", "approx. 10"
    if (ch === "." && ABBREVIATIONS.test(flat.slice(start, i))) continue;
    out.push(flat.slice(start, i + 1).trim());
    start = i + 1;
  }
  if (start < flat.length) out.push(flat.slice(start).trim());
  return out.filter(Boolean);
}
const firstSentences = (text: string, n: number) => splitSentences(text).slice(0, n).join(" ").trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function templateNarration(c: Candidate, category: Category, entity: WdEntity | undefined, labels: MergeInput["labels"], summary?: WpSummary, extract?: string, lang = "en") {
  const L = (qid: string) => labels[qid]?.[lang] ?? labels[qid]?.en ?? qid;
  const classLabel = c.wd ? (labels[c.wd.classes[0]]?.[lang] ?? category) : category;
  const heritage = entity?.heritage.filter((h) => labels[h]).map(L) ?? [];
  // Wikipedia's one-liner is best, unless the article is really about the
  // village or town of the same name ("Rajmachi: village in Maharashtra").
  const settlement = /\b(village|town|city|census town|municipality|taluka|suburb)\b/i;
  const lead = summary?.description && !settlement.test(summary.description) ? cap(summary.description) : cap(classLabel);
  const year = entity?.inception ? formatInception(entity.inception) : "";
  let famousFor: string;
  if (lang === "en") {
    const bits = [lead];
    // Skip "from 1892" when the description already says "built 1892": compare
    // the four-digit year, whatever form the inception came in.
    const y4 = year.match(/\d{3,4}/)?.[0];
    if (year && !(y4 && lead.includes(y4))) bits.push(`from ${year}`);
    if (heritage.length) bits.push(`a ${heritage[0]}`);
    famousFor = bits.length > 1 ? `${bits[0]}, ${bits.slice(1).join(", ")}.` : `${bits[0]}.`;
  } else {
    // Other languages: no English connectors; a plain comma list reads fine in Hindi and Marathi.
    famousFor = [lead, heritage[0]].filter(Boolean).join(", ") + (lang === "hi" || lang === "mr" ? "।" : ".");
  }
  famousFor = famousFor.replace(/\.\.$/, ".");
  const teaser = summary ? firstSentences(summary.extract, 2) : famousFor;
  const script = extract ? firstSentences(extract, 8) : summary ? summary.extract : famousFor;
  return { famousFor: famousFor.slice(0, 200), teaser, script };
}

// Wikidata inceptions arrive as "+1892-01-01T00:00:00Z", "1892-01-01",
// "1892" or "-200" (BCE). Keep the year only.
const formatInception = (s: string) => {
  const m = s.match(/^([+-]?)(\d{1,4})/);
  if (!m) return s;
  const y = Number(m[2]);
  return m[1] === "-" ? `${y} BCE` : String(y);
};

/** Commons file name → a sized thumbnail URL via Special:FilePath. */
export const commonsThumb = (file: string, width = 640) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;

// ---- assemble ----

export function buildPlaces(input: MergeInput): Place[] {
  const cands = matchCandidates(input.osm, input.wdItems);
  const places: Place[] = [];
  for (const c of cands) {
    const entity = c.qid ? input.entities[c.qid] : undefined;
    const enTitle = entity?.sitelinks.enwiki ?? (c.osm?.wikipedia?.lang === "en" ? c.osm.wikipedia.title : undefined);
    const summary = enTitle ? input.summaries[`en:${enTitle}`] : undefined;
    const views = enTitle ? (input.views[`en:${enTitle}`] ?? null) : null;
    const extract = enTitle ? input.extracts[`en:${enTitle}`] : undefined;
    const category = categoryFor(c, entity);
    const images = [summary?.thumbnail, summary?.originalImage, entity?.image ? commonsThumb(entity.image) : undefined, c.wd?.image ? commonsThumb(c.wd.image) : undefined]
      .filter((u): u is string => !!u)
      .filter((u, i, arr) => arr.indexOf(u) === i)
      .slice(0, 4);
    const sc = score(c, category, entity, views, !!summary, images.length > 0);
    const L = (qid: string) => input.labels[qid]?.en ?? qid;

    const translations: Place["translations"] = {};
    for (const lang of ["hi", "mr"]) {
      const title = entity?.sitelinks[`${lang}wiki`];
      const s = title ? input.summaries[`${lang}:${title}`] : undefined;
      if (s) translations[lang] = templateNarration(c, category, entity, input.labels, s, input.extracts[`${lang}:${title}`], lang);
    }

    const id = c.qid ? `wd:${c.qid}` : `osm:${c.osm!.osmId.replace("/", "")}`;
    const place = PlaceSchema.parse({
      id,
      packIds: [input.packId],
      name: c.name,
      localName: entity?.labels.hi ?? entity?.labels.mr ?? c.osm?.names.local ?? c.osm?.names.hi ?? c.osm?.names.mr,
      lat: c.lat,
      lng: c.lng,
      geohash: geohash(c),
      category,
      en: templateNarration(c, category, entity, input.labels, summary, extract, "en"),
      translations,
      facts: {
        built: entity?.inception ? formatInception(entity.inception) : undefined,
        by: entity?.architect.length ? entity.architect.map(L).join(", ") : undefined,
        heritage: entity?.heritage.length ? entity.heritage.map(L) : undefined,
        style: entity?.style.length ? entity.style.map(L).join(", ") : undefined,
        religion: entity?.religion.length ? entity.religion.map(L).join(", ") : undefined,
        area: entity?.areaKm2 ? `${entity.areaKm2} km²` : undefined,
        elevation: entity?.elevationM ? `${Math.round(entity.elevationM)} m` : undefined,
      },
      practical: {
        hours: c.osm?.tags.opening_hours,
        fee: c.osm?.tags.fee === "yes" ? (c.osm.tags.charge ?? "Entry fee") : c.osm?.tags.fee === "no" ? "Free" : undefined,
        // Only a real website: the Wikipedia article already sits in `sources`.
        website: c.osm?.tags.website,
      },
      images,
      score: sc,
      sources: { wikidata: c.qid, wikipedia: summary?.url, osm: c.osm?.osmId },
    });
    places.push(place);
  }
  return places.sort((a, b) => b.score - a.score);
}
