// Wikidata: structured facts about places. Two uses: (1) find notable places
// in a bbox by coordinates, independent of whether OSM linked them; (2) fetch
// claims (built when, heritage status, image, ...) and labels per language.

import type { Bbox, FetchLike } from "./overpass";

// Classes of thing a traveller would stop for, with the app category each maps
// to. Items are matched through subclass chains (P31/P279*), so "hill fort"
// matches via "fort". Order matters: the first matching entry wins.
export const PLACE_CLASSES: Array<{ qid: string; label: string; category: string }> = [
  { qid: "Q46169", label: "national park", category: "park" },
  { qid: "Q179049", label: "nature reserve", category: "wildlife" },
  { qid: "Q1107656", label: "garden", category: "park" },
  { qid: "Q35509", label: "cave", category: "cave" },
  { qid: "Q88778578", label: "artificial cave", category: "cave" },
  { qid: "Q839954", label: "archaeological site", category: "monument" },
  { qid: "Q1785071", label: "fort", category: "fort" },
  { qid: "Q57821", label: "fortification", category: "fort" },
  { qid: "Q16560", label: "palace", category: "palace" },
  { qid: "Q842402", label: "Hindu temple", category: "temple" },
  { qid: "Q44539", label: "temple", category: "temple" },
  { qid: "Q32815", label: "mosque", category: "mosque" },
  { qid: "Q16970", label: "church building", category: "church" },
  { qid: "Q1370598", label: "structure of worship", category: "temple" },
  { qid: "Q33506", label: "museum", category: "museum" },
  { qid: "Q1200957", label: "science museum", category: "science" },
  { qid: "Q40357", label: "planetarium", category: "science" },
  { qid: "Q34038", label: "waterfall", category: "waterfall" },
  { qid: "Q131681", label: "reservoir", category: "lake" },
  { qid: "Q23397", label: "lake", category: "lake" },
  { qid: "Q12323", label: "dam", category: "dam" },
  { qid: "Q133056", label: "mountain pass", category: "viewpoint" },
  { qid: "Q2393184", label: "hill station", category: "viewpoint" },
  { qid: "Q8502", label: "mountain", category: "viewpoint" },
  { qid: "Q39816", label: "valley", category: "viewpoint" },
  { qid: "Q40080", label: "beach", category: "beach" },
  { qid: "Q4989906", label: "monument", category: "monument" },
  { qid: "Q5003624", label: "memorial", category: "memorial" },
  { qid: "Q9259", label: "World Heritage Site", category: "unesco" },
  { qid: "Q570116", label: "tourist attraction", category: "other" },
  { qid: "Q2416723", label: "theme park", category: "other" },
  { qid: "Q43501", label: "zoo", category: "wildlife" },
  { qid: "Q1414991", label: "ghat", category: "viewpoint" },
];

export type WdBoxItem = {
  qid: string;
  label: string;
  lat: number;
  lng: number;
  classes: string[]; // matched whitelist class ids
  sitelinks: number;
  image?: string; // Commons file name
};

export function buildBoxQuery(b: Bbox, limit = 2_000): string {
  const classes = PLACE_CLASSES.map((c) => `wd:${c.qid}`).join(" ");
  return `SELECT ?item ?itemLabel ?lat ?lon ?class ?sitelinks ?image WHERE {
  VALUES ?class { ${classes} }
  SERVICE wikibase:box {
    ?item wdt:P625 ?loc .
    bd:serviceParam wikibase:cornerSouthWest "Point(${b.west} ${b.south})"^^geo:wktLiteral .
    bd:serviceParam wikibase:cornerNorthEast "Point(${b.east} ${b.north})"^^geo:wktLiteral .
  }
  ?item wdt:P31/wdt:P279* ?class .
  ?item wikibase:sitelinks ?sitelinks .
  OPTIONAL { ?item wdt:P18 ?image . }
  BIND(geof:latitude(?loc) AS ?lat) BIND(geof:longitude(?loc) AS ?lon)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT ${limit}`;
}

type SparqlBinding = Record<string, { value: string }>;
export type SparqlResponse = { results: { bindings: SparqlBinding[] } };

const qidOf = (uri: string) => uri.slice(uri.lastIndexOf("/") + 1);

/** One row per class match comes back; fold them into one item each. */
export function parseBoxResponse(res: SparqlResponse): WdBoxItem[] {
  const items = new Map<string, WdBoxItem>();
  for (const r of res.results.bindings) {
    const qid = qidOf(r.item.value);
    const it = items.get(qid) ?? {
      qid,
      label: r.itemLabel?.value ?? qid,
      lat: Number(r.lat.value),
      lng: Number(r.lon.value),
      classes: [],
      sitelinks: Number(r.sitelinks?.value ?? 0),
      image: r.image ? decodeURIComponent(r.image.value.replace(/^.*\/Special:FilePath\//, "")) : undefined,
    };
    const cls = qidOf(r.class.value);
    if (!it.classes.includes(cls)) it.classes.push(cls);
    items.set(qid, it);
  }
  // Items whose label is just their Q-id have no English name: not useful to announce.
  return [...items.values()].filter((it) => it.label !== it.qid);
}

export type WdOptions = { fetch?: FetchLike; userAgent?: string };
const UA = "travel-buddy-pack-builder/0.1";

export async function fetchWikidataBox(b: Bbox, opts: WdOptions = {}): Promise<WdBoxItem[]> {
  const fetchFn = opts.fetch ?? fetch;
  const url = `https://query.wikidata.org/sparql?query=${encodeURIComponent(buildBoxQuery(b))}`;
  const res = await fetchFn(url, { headers: { Accept: "application/sparql-results+json", "User-Agent": opts.userAgent ?? UA } });
  if (!res.ok) throw new Error(`Wikidata SPARQL → HTTP ${res.status}`);
  return parseBoxResponse((await res.json()) as SparqlResponse);
}

// ---- entities ----

export type WdEntity = {
  qid: string;
  labels: Record<string, string>; // lang → label
  description?: string; // English
  instanceOf: string[];
  heritage: string[];
  inception?: string; // "1100" or "-0100" style year, or a full ISO date when known
  image?: string;
  style?: string[];
  religion?: string[];
  architect?: string[];
  namedAfter?: string[];
  elevationM?: number;
  areaKm2?: number;
  lengthM?: number;
  heightM?: number;
  coords?: { lat: number; lng: number };
  sitelinks: Record<string, string>; // "enwiki" → title
  sitelinkCount: number;
};

type Snak = { mainsnak?: { datavalue?: { value: unknown } }; rank?: string };
type RawEntity = {
  id: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Snak[]>;
  sitelinks?: Record<string, { title: string }>;
};
export type EntitiesResponse = { entities: Record<string, RawEntity> };

const PROPS = { instanceOf: "P31", inception: "P571", heritage: "P1435", image: "P18", style: "P149", religion: "P140", architect: "P84", namedAfter: "P138", elevation: "P2044", area: "P2046", length: "P2043", height: "P2048", coords: "P625" };

function values(claims: Record<string, Snak[]> | undefined, prop: string): unknown[] {
  const snaks = (claims?.[prop] ?? []).filter((s) => s.rank !== "deprecated");
  const preferred = snaks.filter((s) => s.rank === "preferred");
  return (preferred.length ? preferred : snaks).map((s) => s.mainsnak?.datavalue?.value).filter((v) => v !== undefined);
}
const ids = (vs: unknown[]) => vs.map((v) => (v as { id?: string }).id).filter((x): x is string => !!x);
const qty = (vs: unknown[]) => {
  const v = vs[0] as { amount?: string } | undefined;
  return v?.amount ? Number(v.amount) : undefined;
};
/** Wikidata time "+1100-00-00T00:00:00Z" with precision 9 = year → "1100"; precision 7 = century. */
function year(vs: unknown[]): string | undefined {
  const v = vs[0] as { time?: string; precision?: number } | undefined;
  if (!v?.time) return undefined;
  const m = /^([+-])(\d{4,})-(\d\d)-(\d\d)/.exec(v.time);
  if (!m) return undefined;
  const y = Number(m[2]) * (m[1] === "-" ? -1 : 1);
  if ((v.precision ?? 9) >= 11) return `${y}-${m[3]}-${m[4]}`;
  if ((v.precision ?? 9) >= 9) return String(y);
  if (v.precision === 8) return `${Math.floor(y / 10) * 10}s`;
  if (v.precision === 7) return `${Math.ceil(Math.abs(y) / 100)}${y < 0 ? " BCE" : ""} century`;
  return String(y);
}

export function parseEntities(res: EntitiesResponse): WdEntity[] {
  return Object.values(res.entities)
    .filter((e) => e.labels || e.claims)
    .map((e) => {
      const c = e.claims;
      const coordsV = values(c, PROPS.coords)[0] as { latitude?: number; longitude?: number } | undefined;
      const sitelinks = Object.fromEntries(Object.entries(e.sitelinks ?? {}).map(([k, v]) => [k, v.title]));
      return {
        qid: e.id,
        labels: Object.fromEntries(Object.entries(e.labels ?? {}).map(([k, v]) => [k, v.value])),
        description: e.descriptions?.en?.value,
        instanceOf: ids(values(c, PROPS.instanceOf)),
        heritage: ids(values(c, PROPS.heritage)),
        inception: year(values(c, PROPS.inception)),
        image: (values(c, PROPS.image)[0] as string | undefined) ?? undefined,
        style: ids(values(c, PROPS.style)),
        religion: ids(values(c, PROPS.religion)),
        architect: ids(values(c, PROPS.architect)),
        namedAfter: ids(values(c, PROPS.namedAfter)),
        elevationM: qty(values(c, PROPS.elevation)),
        areaKm2: qty(values(c, PROPS.area)),
        lengthM: qty(values(c, PROPS.length)),
        heightM: qty(values(c, PROPS.height)),
        coords: coordsV?.latitude !== undefined && coordsV.longitude !== undefined ? { lat: coordsV.latitude, lng: coordsV.longitude } : undefined,
        sitelinks,
        sitelinkCount: Object.keys(sitelinks).filter((k) => k.endsWith("wiki")).length,
      };
    });
}

const BATCH = 50; // wbgetentities limit per request

export async function fetchEntities(qids: string[], languages = ["en", "hi", "mr"], opts: WdOptions = {}): Promise<WdEntity[]> {
  const fetchFn = opts.fetch ?? fetch;
  const out: WdEntity[] = [];
  const unique = [...new Set(qids)];
  for (let i = 0; i < unique.length; i += BATCH) {
    const batch = unique.slice(i, i + BATCH);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join("|")}&props=labels|descriptions|claims|sitelinks&languages=${languages.join("|")}&format=json`;
    const res = await fetchFn(url, { headers: { "User-Agent": opts.userAgent ?? UA } });
    if (!res.ok) throw new Error(`Wikidata entities → HTTP ${res.status}`);
    out.push(...parseEntities((await res.json()) as EntitiesResponse));
  }
  return out;
}

/** English labels for referenced items (heritage designations, styles, religions). */
export async function fetchLabels(qids: string[], languages = ["en", "hi", "mr"], opts: WdOptions = {}): Promise<Record<string, Record<string, string>>> {
  const fetchFn = opts.fetch ?? fetch;
  const out: Record<string, Record<string, string>> = {};
  const unique = [...new Set(qids)];
  for (let i = 0; i < unique.length; i += BATCH) {
    const batch = unique.slice(i, i + BATCH);
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${batch.join("|")}&props=labels&languages=${languages.join("|")}&format=json`;
    const res = await fetchFn(url, { headers: { "User-Agent": opts.userAgent ?? UA } });
    if (!res.ok) throw new Error(`Wikidata labels → HTTP ${res.status}`);
    const data = (await res.json()) as EntitiesResponse;
    for (const [qid, e] of Object.entries(data.entities)) {
      out[qid] = Object.fromEntries(Object.entries(e.labels ?? {}).map(([k, v]) => [k, v.value]));
    }
  }
  return out;
}

/** Category for an item from its matched classes, using the whitelist order. */
export function categoryFromClasses(classes: string[]): string {
  for (const c of PLACE_CLASSES) if (classes.includes(c.qid)) return c.category;
  return "other";
}
