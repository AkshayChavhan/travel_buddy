import type { TravelBuddyDB } from "@/lib/db/schema";
import { placesInCells } from "@/lib/db/queries";
import { CATEGORIES, type Category, type Place } from "@/lib/domain/place";
import { bearingDeg, coverCells, distanceM, lookaheadBbox, type LatLng } from "@/lib/engine/geo";

// "What is around me?" for the Nearby screen and the detail page's nearby
// list. Same spatial index as the engine, no heading: a circle, not a corridor.

export type NearbyPlace = {
  place: Place;
  distanceM: number;
  bearingDeg: number;
};

/** Every stored place within `radiusM` of `pos`, nearest first. */
export async function placesAround(
  db: TravelBuddyDB,
  pos: LatLng,
  radiusM: number,
  opts: { exclude?: string } = {},
): Promise<NearbyPlace[]> {
  // A square around the point, then exact distance trims its corners.
  const rows = await placesInCells(db, coverCells(lookaheadBbox(pos, null, 0, radiusM)));
  const out: NearbyPlace[] = [];
  for (const place of rows) {
    if (place.id === opts.exclude) continue;
    const d = distanceM(pos, place);
    if (d > radiusM) continue;
    out.push({ place, distanceM: d, bearingDeg: bearingDeg(pos, place) });
  }
  return out.sort((a, b) => a.distanceM - b.distanceM);
}

/** Sections in the fixed category order, empty categories left out. */
export function groupByCategory<T extends { place: Place }>(items: T[]): Array<{ category: Category; items: T[] }> {
  const by = new Map<Category, T[]>();
  for (const it of items) by.set(it.place.category, [...(by.get(it.place.category) ?? []), it]);
  return CATEGORIES.filter((c) => by.has(c)).map((category) => ({ category, items: by.get(category)! }));
}

const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"] as const;

/** "north-east" for 45°. Standing still there is no heading, so left/right is meaningless; this still works. */
export function compassPoint(bearing: number): (typeof POINTS)[number] {
  return POINTS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

/** Human labels for category keys, shared by the Nearby sections and detail badges. */
export const CATEGORY_LABELS: Record<Category, string> = {
  fort: "Forts",
  palace: "Palaces",
  monument: "Monuments",
  temple: "Temples",
  mosque: "Mosques",
  church: "Churches",
  gurudwara: "Gurudwaras",
  museum: "Museums",
  science: "Science centres",
  cave: "Caves",
  park: "Parks",
  wildlife: "Wildlife",
  waterfall: "Waterfalls",
  lake: "Lakes",
  dam: "Dams",
  viewpoint: "Viewpoints",
  beach: "Beaches",
  market: "Markets",
  food: "Food",
  memorial: "Memorials",
  unesco: "Heritage sites",
  other: "Other places",
};
