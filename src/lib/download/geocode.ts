// Place-name search for the Download screen's Trip and City tabs, through our
// own /api/geocode proxy (Nominatim requires a User-Agent and ≤ 1 request/s,
// which the server enforces on behalf of all phones).

export type GeoHit = { name: string; lat: number; lng: number; kind: string; bbox?: [number, number, number, number] };

type NominatimRow = { display_name: string; lat: string; lon: string; type?: string; category?: string; addresstype?: string; boundingbox?: [string, string, string, string] };

export function parseNominatim(rows: NominatimRow[]): GeoHit[] {
  return rows.map((r) => ({
    name: r.display_name,
    lat: Number(r.lat),
    lng: Number(r.lon),
    kind: r.addresstype ?? r.type ?? r.category ?? "place",
    // Nominatim's box is [south, north, west, east] as strings.
    bbox: r.boundingbox ? [Number(r.boundingbox[2]), Number(r.boundingbox[0]), Number(r.boundingbox[3]), Number(r.boundingbox[1])] : undefined,
  }));
}

export async function geocode(q: string, fetchFn: (u: string) => Promise<Response> = fetch): Promise<GeoHit[]> {
  if (q.trim().length < 2) return [];
  const res = await fetchFn(`/api/geocode?q=${encodeURIComponent(q.trim())}`);
  if (!res.ok) return [];
  return (await res.json()) as GeoHit[];
}
