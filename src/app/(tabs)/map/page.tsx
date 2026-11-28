"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { LocateFixed } from "lucide-react";
import { LazyMap } from "@/components/map/lazy-map";
import { MapPlaceCard } from "@/components/map/place-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db";
import { useSettings } from "@/lib/db/hooks";
import { unionBbox } from "@/lib/map/geojson";
import { useMapStore } from "@/lib/map/map-store";
import { useLocation } from "@/lib/place/use-location";
import { pathBbox } from "@/lib/trips/trips";
import { useTrip } from "@/lib/trips/use-trips";

export default function MapPage() {
  const places = useLiveQuery(() => db.places.toArray(), []);
  const packs = useLiveQuery(() => db.packs.where("status").equals("ready").toArray(), []);
  const { settings } = useSettings();
  const loc = useLocation();
  // The focus request is read once on mount and cleared at once, so a later
  // plain visit frames the packs again. (Reading it live and clearing on
  // unmount lost it under React's development double-effect.)
  const [focus] = useState(() => useMapStore.getState().focus);
  const setFocus = useMapStore((s) => s.setFocus);
  const [selectedId, setSelectedId] = useState<string | null>(focus?.placeId ?? null);
  const [recentre, setRecentre] = useState<{ center: [number, number]; zoom: number } | null>(null);

  // A trip focus frames the route instead of the packs and draws the path.
  const trip = useTrip(focus?.tripId ?? null);
  const packsFit = useMemo(() => unionBbox((packs ?? []).map((p) => p.bbox)), [packs]);
  const tripFit = useMemo(() => (trip ? pathBbox(trip.trip.path) : null), [trip]);
  const fit = focus?.tripId ? tripFit : packsFit;
  const cameraFocus = focus?.tripId ? null : focus;
  const selected = useMemo(() => places?.find((p) => p.id === selectedId) ?? null, [places, selectedId]);
  const onSelect = useCallback((id: string | null) => setSelectedId(id), []);

  useEffect(() => setFocus(null), [setFocus]);

  const radiusM = focus?.radiusM ?? null;
  const position = focus?.radiusM && focus.center ? { lng: focus.center[0], lat: focus.center[1] } : loc.pos;

  return (
    <main className="relative flex flex-1 flex-col" style={{ minHeight: "calc(100dvh - 4.5rem - env(safe-area-inset-bottom))" }}>
      {packs && packs.length === 0 ? (
        <div className="flex flex-col gap-3 px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
          <h1 className="text-2xl font-semibold">Map</h1>
          <p className="text-muted-foreground">The map works from the packs on this phone. Download a region or a trip to see its places here.</p>
          <Link href="/download" className={buttonVariants({ size: "lg", className: "w-fit" })}>Download a pack</Link>
        </div>
      ) : (
        <>
          <h1 className="sr-only">Map</h1>
          <LazyMap
            className="absolute inset-0"
            places={places ?? []}
            position={position}
            radiusM={radiusM}
            path={trip?.trip.path ?? null}
            fit={fit}
            focus={recentre ?? cameraFocus}
            selectedId={selectedId}
            onSelectPlace={onSelect}
          />
          {loc.pos ? (
            <Button
              size="icon-xl"
              variant="secondary"
              className="absolute top-[calc(0.75rem+env(safe-area-inset-top))] right-3 rounded-full shadow"
              aria-label="Centre on me"
              onClick={() => setRecentre({ center: [loc.pos!.lng, loc.pos!.lat], zoom: 13 })}
            >
              <LocateFixed aria-hidden />
            </Button>
          ) : null}
          {selected ? <MapPlaceCard place={selected} position={loc.pos} units={settings.units} onClose={() => setSelectedId(null)} /> : null}
        </>
      )}
    </main>
  );
}
