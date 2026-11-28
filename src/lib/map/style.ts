import { MAP_ATTRIBUTION, SOURCE_MAX_ZOOM, STYLE_URL, TILE_URL_TEMPLATE } from "./config";

// The hosted style knows its tiles by URL; the phone's map must ask the
// tb:// protocol instead, so the style is rewritten once after fetching.

export type StyleJson = {
  version: number;
  sources: Record<string, Record<string, unknown> & { type: string }>;
  layers: Array<Record<string, unknown> & { id: string; type: string; source?: string }>;
  glyphs?: string;
  sprite?: string | Array<{ id: string; url: string }>;
  [k: string]: unknown;
};

export const VECTOR_SOURCE_ID = "openmaptiles";

/** Point the vector source at the protocol and drop online-only raster layers. */
export function rewriteStyle(style: StyleJson): StyleJson {
  const sources: StyleJson["sources"] = {};
  const dropped = new Set<string>();
  for (const [id, src] of Object.entries(style.sources)) {
    if (src.type === "vector") {
      sources[VECTOR_SOURCE_ID] = { type: "vector", tiles: [TILE_URL_TEMPLATE], minzoom: 0, maxzoom: SOURCE_MAX_ZOOM, attribution: MAP_ATTRIBUTION };
      if (id !== VECTOR_SOURCE_ID) dropped.add(id); // layers must be re-pointed below
    } else {
      dropped.add(id); // raster hillshade etc.: fetched live, blank offline, so left out everywhere
    }
  }
  const vectorIds = new Set(Object.entries(style.sources).filter(([, s]) => s.type === "vector").map(([id]) => id));
  const layers = style.layers
    .filter((l) => !l.source || vectorIds.has(l.source) || l.type === "background")
    .map((l) => (l.source && vectorIds.has(l.source) ? { ...l, source: VECTOR_SOURCE_ID } : l));
  return { ...style, sources, layers };
}

export async function loadMapStyle(fetchFn: typeof fetch = fetch, url = STYLE_URL): Promise<StyleJson> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Map style unavailable (${res.status})`);
  return rewriteStyle((await res.json()) as StyleJson);
}
