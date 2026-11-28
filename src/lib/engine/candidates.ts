import type { Place } from "@/lib/domain/place";
import type { TravelMode } from "./mode";
import { bearingDeg, coverCells, distanceM, lookaheadBbox, relativeAngleDeg, type LatLng } from "./geo";

// Decides which stored places are worth considering right now, given where
// the traveller is, which way they face and how fast they move (PLAN 5.1, 5.2).

export type Candidate = {
  place: Place;
  distanceM: number;
  bearingDeg: number;
  relDeg: number | null; // null when there is no heading
};

export type SearchArea = {
  aheadM: number; // how far ahead to look
  halfWidthM: number; // how far to each side
  maxRelDeg: number; // ignore places further behind than this (180 = no filter)
  minScore: number; // importance threshold for announcing (PLAN 4.3)
};

/** The search parameters for each mode. `lookaheadKm` is the user setting for driving. */
export function searchAreaFor(mode: TravelMode, speedMps: number, lookaheadKm = 5): SearchArea {
  switch (mode) {
    case "driving": {
      // Faster → look further, so the announcement lands ~2 minutes before the place.
      const aheadM = Math.min(10_000, Math.max(3_000, Math.min(lookaheadKm * 1000, speedMps * 120)));
      return { aheadM, halfWidthM: 4_000, maxRelDeg: 100, minScore: 55 };
    }
    case "walking":
      return { aheadM: 300, halfWidthM: 400, maxRelDeg: 180, minScore: 30 };
    case "stopped":
    default:
      return { aheadM: 0, halfWidthM: 2_000, maxRelDeg: 180, minScore: 0 };
  }
}

/** Geohash prefixes to query for the given situation. */
export function cellsToQuery(pos: LatLng, headingDeg: number | null, area: SearchArea): string[] {
  const heading = area.aheadM > 0 ? headingDeg : null;
  return coverCells(lookaheadBbox(pos, heading, area.aheadM, area.halfWidthM));
}

/**
 * Filters and enriches the rows the prefix query returned. The bbox
 * over-fetched; this applies the exact rules: within range, not behind us,
 * important enough. Sorted by importance then nearness.
 */
export function selectCandidates(
  places: Place[],
  pos: LatLng,
  headingDeg: number | null,
  area: SearchArea,
): Candidate[] {
  const maxDist = area.aheadM > 0 ? Math.hypot(area.aheadM, area.halfWidthM) : area.halfWidthM;
  const out: Candidate[] = [];
  for (const place of places) {
    if (place.score < area.minScore) continue;
    const d = distanceM(pos, place);
    if (d > maxDist) continue;
    const b = bearingDeg(pos, place);
    const rel = headingDeg === null ? null : relativeAngleDeg(headingDeg, b);
    if (rel !== null && Math.abs(rel) > area.maxRelDeg) continue;
    // In driving mode also require the place to be within the corridor width,
    // not just the circle: a place 4 km to the side and 1 km ahead is still out.
    if (rel !== null && area.aheadM > 0) {
      const side = Math.abs(d * Math.sin((rel * Math.PI) / 180));
      const ahead = d * Math.cos((rel * Math.PI) / 180);
      if (side > area.halfWidthM || ahead > area.aheadM || ahead < -500) continue;
    }
    out.push({ place, distanceM: d, bearingDeg: b, relDeg: rel });
  }
  return out.sort((a, b) => b.place.score - a.place.score || a.distanceM - b.distanceM);
}
