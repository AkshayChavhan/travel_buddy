"use client";

import Link from "next/link";
import { Info, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Place } from "@/lib/domain/place";
import type { LatLng } from "@/lib/engine/geo";
import { distanceM } from "@/lib/engine/geo";
import { distancePhrase, type Units } from "@/lib/engine/phrase";
import { CATEGORY_LABELS } from "@/lib/place/nearby";
import { PlayButton } from "@/components/place/play-button";

// The card under the map for a tapped pin: same Play and Details as Nearby.
export function MapPlaceCard({ place, position, units, onClose }: { place: Place; position: LatLng | null; units: Units; onClose: () => void }) {
  return (
    <div className="absolute inset-x-3 bottom-10 flex items-center gap-3 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur" role="dialog" aria-label={place.name}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold">{place.name}</p>
        <p className="text-sm text-muted-foreground">
          {CATEGORY_LABELS[place.category]}
          {position ? ` · ${distancePhrase(distanceM(position, place), units)}` : ""}
        </p>
      </div>
      <PlayButton place={place} kind="short" />
      <Link href={`/place/${encodeURIComponent(place.id)}`} className={buttonVariants({ size: "icon-xl", variant: "outline" })} aria-label={`Details for ${place.name}`}>
        <Info aria-hidden />
      </Link>
      <Button size="icon-sm" variant="ghost" aria-label="Close" onClick={onClose} className="absolute -top-2 -right-2 rounded-full border bg-background">
        <X aria-hidden />
      </Button>
    </div>
  );
}
