"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABELS } from "@/lib/place/nearby";
import { useMarkedPlaces } from "@/lib/place/use-marks";

// Home: the places the user bookmarked, newest first.
export function SavedCard() {
  const saved = useMarkedPlaces("savedAt");
  if (!saved || saved.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Saved places</CardTitle>
        <CardDescription>{saved.length} place{saved.length === 1 ? "" : "s"} you bookmarked.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y">
          {saved.slice(0, 8).map(({ place }) => (
            <li key={place.id}>
              <Link href={`/place/${encodeURIComponent(place.id)}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <span className="truncate font-medium">{place.name}</span>
                <span className="shrink-0 text-sm text-muted-foreground">{CATEGORY_LABELS[place.category]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
