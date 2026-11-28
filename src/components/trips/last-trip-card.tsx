"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LazyMap } from "@/components/map/lazy-map";
import { useMapStore } from "@/lib/map/map-store";
import { pathBbox, tripDuration } from "@/lib/trips/trips";
import { useLastTrip } from "@/lib/trips/use-trips";

// Home: what the last guide session recorded, with its route on a still map.
export function LastTripCard() {
  const last = useLastTrip();
  const router = useRouter();
  const setFocus = useMapStore((s) => s.setFocus);
  if (last === undefined) return null;
  if (last === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Last trip</CardTitle>
          <CardDescription>Your trips will appear here once the guide has run.</CardDescription>
        </CardHeader>
      </Card>
    );
  }
  const { trip, heard } = last;
  const when = new Date(trip.startedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const duration = tripDuration(trip);
  const fit = pathBbox(trip.path);
  const open = () => {
    if (trip.id === undefined) return;
    setFocus({ center: fit ? [(fit[0] + fit[2]) / 2, (fit[1] + fit[3]) / 2] : [78, 21], tripId: trip.id });
    router.push("/map");
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>Last trip</CardTitle>
        <CardDescription>
          {when}{duration ? ` · ${duration}` : " · still running"} · {trip.distanceKm} km · {heard.length} place{heard.length === 1 ? "" : "s"} heard
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {fit ? (
          <button type="button" onClick={open} className="relative block h-40 w-full overflow-hidden rounded-lg border" aria-label="Open the last trip on the map">
            <LazyMap className="absolute inset-0" places={heard} path={trip.path} fit={fit} interactive={false} />
            <span className="pointer-events-none absolute right-2 bottom-2 rounded-md bg-background/90 px-2 py-1 text-xs font-medium shadow">Open map</span>
          </button>
        ) : (
          <p className="text-sm text-muted-foreground">Too short to draw.</p>
        )}
        {heard.length > 0 ? <p className="truncate text-sm text-muted-foreground">Heard: {heard.map((p) => p.name).join(", ")}</p> : null}
      </CardContent>
    </Card>
  );
}
