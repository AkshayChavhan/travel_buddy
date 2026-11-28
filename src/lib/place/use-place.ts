"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { Place } from "@/lib/domain/place";
import type { LatLng } from "@/lib/engine/geo";
import { placesAround, type NearbyPlace } from "./nearby";

// Live reads for the screens. `undefined` = still loading, `null` = not on this phone.
export function usePlace(id: string): Place | null | undefined {
  return useLiveQuery(async () => (await db.places.get(id)) ?? null, [id]);
}

export function useNearby(pos: LatLng | null, radiusM: number, exclude?: string): NearbyPlace[] | undefined {
  return useLiveQuery(
    () => (pos ? placesAround(db, pos, radiusM, { exclude }) : Promise.resolve([] as NearbyPlace[])),
    [pos?.lat, pos?.lng, radiusM, exclude],
  );
}
