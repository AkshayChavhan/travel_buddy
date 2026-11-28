// OpenStreetMap via the Overpass API: the first source of candidate places.
// Overpass gives geometry, names and tags; the Wikidata/Wikipedia links on
// those tags are the bridge to facts and descriptions.

export type Bbox = { south: number; west: number; north: number; east: number };

export type RawOsmPlace = {
  osmId: string; // "node/123", "way/456", "relation/789"
  lat: number;
  lng: number;
  name: string;
  names: Record<string, string>; // "name:hi", "name:mr", ... → value, keyed by language
  tags: Record<string, string>;
  wikidata?: string; // "Q123"
  wikipedia?: { lang: string; title: string };
  kind: string; // the tag that qualified it, e.g. "historic=fort"
};

// What counts as a place worth telling a traveller about (PLAN 1.2). Each line
// is one Overpass "statement"; results are unioned. Only named things, and
// places of worship only when they are linked to Wikidata/Wikipedia, because
// every village has a dozen unnamed shrines.
const SELECTORS = [
  `nwr["tourism"~"^(attraction|museum|viewpoint|zoo|aquarium|theme_park|gallery)$"]["name"]`,
  `nwr["historic"]["name"]`,
  `nwr["natural"~"^(cave_entrance|waterfall|arch|hot_spring|peak)$"]["name"]`,
  `nwr["waterway"="waterfall"]["name"]`,
  `nwr["leisure"="nature_reserve"]["name"]`,
  `nwr["boundary"="national_park"]["name"]`,
  `nwr["amenity"="place_of_worship"]["name"]["wikidata"]`,
  `nwr["amenity"="place_of_worship"]["name"]["wikipedia"]`,
  `nwr["man_made"="dam"]["name"]`,
  `nwr["water"="reservoir"]["name"]`,
  `nwr["natural"="water"]["name"]["wikidata"]`,
  `nwr["amenity"~"^(planetarium|science_center)$"]["name"]`,
  `nwr["tourism"="museum"]`,
];

export function buildOverpassQuery(b: Bbox, timeoutS = 90): string {
  const box = `(${b.south},${b.west},${b.north},${b.east})`;
  const body = SELECTORS.map((s) => `  ${s}${box};`).join("\n");
  // `out center` gives ways and relations a single representative point.
  return `[out:json][timeout:${timeoutS}];\n(\n${body}\n);\nout center tags;`;
}

export const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type OverpassOptions = {
  fetch?: FetchLike;
  endpoints?: string[];
  userAgent?: string;
  maxAttemptsPerEndpoint?: number;
  sleep?: (ms: number) => Promise<void>;
};

/**
 * Runs the query against the public endpoints in turn with exponential
 * backoff. Public Overpass servers are shared and often "at capacity"; the
 * main one also answers 406 to requests without a User-Agent.
 */
export async function fetchOverpass(b: Bbox, opts: OverpassOptions = {}): Promise<OverpassResponse> {
  const fetchFn = opts.fetch ?? fetch;
  const endpoints = opts.endpoints ?? OVERPASS_ENDPOINTS;
  const attempts = opts.maxAttemptsPerEndpoint ?? 3;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const query = buildOverpassQuery(b);
  let lastError = "no endpoints";
  for (const endpoint of endpoints) {
    for (let i = 0; i < attempts; i++) {
      try {
        const res = await fetchFn(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": opts.userAgent ?? "travel-buddy-pack-builder/0.1" },
          body: `data=${encodeURIComponent(query)}`,
        });
        if (res.ok) return (await res.json()) as OverpassResponse;
        lastError = `${endpoint} → HTTP ${res.status}`;
        if (res.status === 400) throw new Error(`Overpass rejected the query: ${await res.text()}`); // our bug, no retry
      } catch (e) {
        if (e instanceof Error && e.message.startsWith("Overpass rejected")) throw e;
        lastError = `${endpoint} → ${e instanceof Error ? e.message : String(e)}`;
      }
      await sleep(2_000 * 2 ** i);
    }
  }
  throw new Error(`Overpass unavailable: ${lastError}`);
}

export type OverpassElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};
export type OverpassResponse = { elements: OverpassElement[] };

const KIND_KEYS = ["tourism", "historic", "natural", "waterway", "leisure", "boundary", "amenity", "man_made", "water"] as const;

/** Turns Overpass elements into named, located candidates. Unnamed things are dropped. */
export function parseOverpass(res: OverpassResponse): RawOsmPlace[] {
  const out: RawOsmPlace[] = [];
  for (const el of res.elements) {
    const tags = el.tags ?? {};
    const name = tags["name:en"] ?? tags.name;
    if (!name) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    const names: Record<string, string> = {};
    for (const [k, v] of Object.entries(tags)) {
      const m = /^name:([a-z]{2,3})$/.exec(k);
      if (m) names[m[1]] = v;
    }
    if (tags.name && !tags["name:en"]) names.local = tags.name;
    const kindKey = KIND_KEYS.find((k) => tags[k]);
    const wp = tags.wikipedia ? parseWikipediaTag(tags.wikipedia) : undefined;
    out.push({
      osmId: `${el.type}/${el.id}`,
      lat,
      lng,
      name,
      names,
      tags,
      wikidata: tags.wikidata && /^Q\d+$/.test(tags.wikidata) ? tags.wikidata : undefined,
      wikipedia: wp,
      kind: kindKey ? `${kindKey}=${tags[kindKey]}` : "unknown",
    });
  }
  return out;
}

function parseWikipediaTag(v: string): { lang: string; title: string } | undefined {
  const m = /^([a-z]{2,3}):(.+)$/.exec(v);
  return m ? { lang: m[1], title: m[2].replace(/_/g, " ") } : undefined;
}
