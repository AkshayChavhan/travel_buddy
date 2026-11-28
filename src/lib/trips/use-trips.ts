"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { heardPlaces, lastTrip, type TripWithPlaces } from "./trips";

export function useLastTrip(): TripWithPlaces | null | undefined {
  return useLiveQuery(() => lastTrip(db), []);
}

export function useTrip(tripId: number | null): TripWithPlaces | null | undefined {
  return useLiveQuery(async () => {
    if (tripId === null) return null;
    const trip = await db.trips.get(tripId);
    return trip ? { trip, heard: await heardPlaces(db, tripId) } : null;
  }, [tripId]);
}
