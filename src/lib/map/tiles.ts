// Web Mercator tile maths and "which tiles does a pack need". Pure functions.

export type Tile = { z: number; x: number; y: number };
export type Bbox = [west: number, south: number, east: number, north: number];

export const tileKey = (t: Tile) => `${t.z}/${t.x}/${t.y}`;

export function parseTileKey(key: string): Tile | null {
  const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(key);
  return m ? { z: Number(m[1]), x: Number(m[2]), y: Number(m[3]) } : null;
}

const MAX_LAT = 85.0511; // Web Mercator's edge; beyond it the projection blows up

/** Tile column and row containing a point at zoom `z`. */
export function lngLatToTile(lng: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const clampedLat = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  const x = Math.floor(((lng + 180) / 360) * n);
  const rad = (clampedLat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  return { x: Math.min(n - 1, Math.max(0, x)), y: Math.min(n - 1, Math.max(0, y)) };
}

/** Every tile at zoom `z` that touches the bbox. */
export function tilesForBbox(bbox: Bbox, z: number): Tile[] {
  const [w, s, e, n] = bbox;
  const a = lngLatToTile(w, n, z); // top-left
  const b = lngLatToTile(e, s, z); // bottom-right
  const out: Tile[] = [];
  for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) out.push({ z, x, y });
  return out;
}

export function countTilesForBbox(bbox: Bbox, z: number): number {
  const [w, s, e, n] = bbox;
  const a = lngLatToTile(w, n, z);
  const b = lngLatToTile(e, s, z);
  return (b.x - a.x + 1) * (b.y - a.y + 1);
}

// Roughly 40 MB of vector tiles at ~15 KB each; PLAN 4.5 budgets 10 to 80 MB
// of tiles per pack. z14 is the source's deepest level (street detail).
export const TILE_BUDGET = 2_500;
export const MIN_PACK_ZOOM = 10;

/**
 * The deepest zoom a pack can afford: start at the source maximum and step
 * back until the whole pyramid (z0 to that zoom) fits the budget. A corridor
 * gets z14, a district z12 or so; low zooms are always included so the map
 * is never blank when zoomed out.
 */
export function maxZoomForBbox(bbox: Bbox, budget = TILE_BUDGET, sourceMax = 14): number {
  for (let z = sourceMax; z > MIN_PACK_ZOOM; z--) {
    if (countPyramid(bbox, z) <= budget) return z;
  }
  return MIN_PACK_ZOOM;
}

export function countPyramid(bbox: Bbox, maxZoom: number): number {
  let n = 0;
  for (let z = 0; z <= maxZoom; z++) n += countTilesForBbox(bbox, z);
  return n;
}

/** All tiles a pack should store, shallow zooms first so progress is useful early. */
export function tilesForPack(bbox: Bbox, maxZoom = maxZoomForBbox(bbox)): Tile[] {
  const out: Tile[] = [];
  for (let z = 0; z <= maxZoom; z++) out.push(...tilesForBbox(bbox, z));
  return out;
}

/** Fill the XYZ template from a TileJSON with a tile's coordinates. */
export function tileUrl(template: string, t: Tile): string {
  return template.replace("{z}", String(t.z)).replace("{x}", String(t.x)).replace("{y}", String(t.y));
}
