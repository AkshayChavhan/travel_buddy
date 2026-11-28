import type { TravelBuddyDB } from "@/lib/db/schema";
import { TILEJSON_URL, TILE_PROTOCOL } from "./config";
import { getTile } from "./tile-store";
import { parseTileKey, tileUrl } from "./tiles";

// The `tb://tiles/{z}/{x}/{y}` protocol MapLibre asks for every tile through:
// the phone's own tiles first, the network second, an empty tile last.

const TEMPLATE_KV_KEY = "map:tileTemplate";

type Fetch = typeof fetch;

// The first tiles of a map are requested in parallel; one TileJSON fetch
// serves all of them instead of one each.
let inflight: Promise<string | null> | null = null;

/** The XYZ template from the TileJSON, remembered in `kv` so it is known offline. */
export async function getTileTemplate(db: TravelBuddyDB, fetchFn: Fetch = fetch, tileJsonUrl = TILEJSON_URL): Promise<string | null> {
  const cached = await db.kv.get(TEMPLATE_KV_KEY);
  if (cached) return cached.value as string;
  if (!inflight) {
    inflight = fetchTemplate(db, fetchFn, tileJsonUrl).finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

async function fetchTemplate(db: TravelBuddyDB, fetchFn: Fetch, tileJsonUrl: string): Promise<string | null> {
  try {
    const res = await fetchFn(tileJsonUrl);
    if (!res.ok) return null;
    const json = (await res.json()) as { tiles?: string[] };
    const template = json.tiles?.[0];
    if (!template) return null;
    await db.kv.put({ key: TEMPLATE_KV_KEY, value: template, updatedAt: new Date().toISOString() });
    return template;
  } catch {
    return null;
  }
}

export type TileResponse = { data: ArrayBuffer };

const EMPTY = new ArrayBuffer(0); // a zero-byte protobuf is a valid, empty vector tile

/** Handles one tile request. Exported on its own so tests need no MapLibre. */
export async function handleTileRequest(db: TravelBuddyDB, url: string, signal?: AbortSignal, fetchFn: Fetch = fetch): Promise<TileResponse> {
  const key = url.replace(`${TILE_PROTOCOL}://tiles/`, "");
  const tile = parseTileKey(key);
  if (!tile) throw new Error(`Bad tile URL: ${url}`);
  const stored = await getTile(db, key);
  if (stored) return { data: toArrayBuffer(stored.data) };
  const template = await getTileTemplate(db, fetchFn);
  if (!template) return { data: EMPTY };
  try {
    const res = await fetchFn(tileUrl(template, tile), { signal });
    if (!res.ok) return { data: EMPTY }; // 204 "no data here" and 404 alike: nothing to draw
    return { data: await res.arrayBuffer() };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    return { data: EMPTY }; // offline and not stored: blank, not broken
  }
}

/** Register with MapLibre once per page. */
export function registerTileProtocol(maplibre: { addProtocol: (name: string, fn: (params: { url: string }, ac: AbortController) => Promise<TileResponse>) => void }, db: TravelBuddyDB) {
  maplibre.addProtocol(TILE_PROTOCOL, (params, ac) => handleTileRequest(db, params.url, ac.signal));
}

// IndexedDB hands back a Uint8Array view; MapLibre wants a standalone buffer.
function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  if (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength && u8.buffer instanceof ArrayBuffer) return u8.buffer;
  return u8.slice().buffer as ArrayBuffer;
}
