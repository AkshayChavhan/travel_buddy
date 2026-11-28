// Where map tiles and the map style come from. Defaults point at OpenFreeMap
// (no key, open CORS, OpenMapTiles schema); production should self-host the
// same schema, see docs/PENDING.md. Both are read on the phone, hence NEXT_PUBLIC.
export const TILEJSON_URL = process.env.NEXT_PUBLIC_TILES_TILEJSON ?? "https://tiles.openfreemap.org/planet";
export const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE ?? "https://tiles.openfreemap.org/styles/liberty";

// Required by the licences: OpenMapTiles (BSD/CC-BY), OpenStreetMap (ODbL).
export const MAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

export const TILE_PROTOCOL = "tb";
export const TILE_URL_TEMPLATE = `${TILE_PROTOCOL}://tiles/{z}/{x}/{y}`;
export const SOURCE_MAX_ZOOM = 14;
