import type { LatLng } from "@/lib/engine/geo";

// The same coarse Mumbai–Pune Expressway route as tests/fixtures/pune-lonavala.gpx,
// from Kamshet to Bor Ghat, so the first announcement comes within seconds.
export const DEMO_ROUTE: LatLng[] = [
  { lat: 18.755, lng: 73.57 }, // Kamshet
  { lat: 18.76, lng: 73.51 }, // Karla
  { lat: 18.75, lng: 73.45 }, // Malavli
  { lat: 18.745, lng: 73.415 }, // Lonavala
  { lat: 18.755, lng: 73.385 }, // Khandala
  { lat: 18.77, lng: 73.355 }, // Bor Ghat
];
