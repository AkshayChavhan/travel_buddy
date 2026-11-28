"use client";

import Link from "next/link";
import type { NearbyPlace } from "@/lib/place/nearby";
import { CATEGORY_LABELS, compassPoint } from "@/lib/place/nearby";
import { distancePhrase, type Units } from "@/lib/engine/phrase";
import { PlayButton } from "./play-button";

// One place in a Nearby list: tap the text for details, the button to hear it.
export function NearbyRow({ item, units }: { item: NearbyPlace; units: Units }) {
  const dist = distancePhrase(item.distanceM, units);
  const where = dist === "right here" ? dist : `${dist} ${compassPoint(item.bearingDeg)}`;
  return (
    <li className="flex items-center gap-3 rounded-lg bg-secondary pr-2">
      <Link href={`/place/${encodeURIComponent(item.place.id)}`} className="flex min-h-16 min-w-0 flex-1 flex-col justify-center px-3 py-2">
        <span className="truncate text-base font-medium">{item.place.name}</span>
        <span className="text-sm text-muted-foreground">
          {CATEGORY_LABELS[item.place.category]} · {where}
        </span>
      </Link>
      <PlayButton place={item.place} kind="short" />
    </li>
  );
}
