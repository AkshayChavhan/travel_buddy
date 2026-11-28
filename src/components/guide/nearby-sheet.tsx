"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { Candidate } from "@/lib/engine/candidates";
import { distancePhrase } from "@/lib/engine/phrase";

// Opens by itself when the traveller stops (PLAN 5.4). The full Nearby tab
// (topic 08) has filters and search; this is the in-guide version, with each
// name linking to the place's detail page.
export function NearbySheet({ nearby, units, onPlay, onDismiss }: { nearby: Candidate[] | null; units: "metric" | "imperial"; onPlay: (c: Candidate) => void; onDismiss: () => void }) {
  const groups = new Map<string, Candidate[]>();
  for (const c of nearby ?? []) groups.set(c.place.category, [...(groups.get(c.place.category) ?? []), c]);
  return (
    <Sheet open={nearby !== null} onOpenChange={(open) => !open && onDismiss()}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>You have stopped</SheetTitle>
          <SheetDescription>{nearby?.length ?? 0} places within walking or short driving distance.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 pb-[env(safe-area-inset-bottom)]">
          {[...groups.entries()].map(([cat, items]) => (
            <section key={cat} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{cat}</h3>
              {items.map((c) => (
                <div key={c.place.id} className="flex items-center justify-between gap-3 rounded-lg bg-secondary px-3 py-2">
                  <Link href={`/place/${encodeURIComponent(c.place.id)}`} className="flex min-w-0 flex-1 flex-col py-1">
                    <span className="truncate text-base font-medium">{c.place.name}</span>
                    <span className="text-sm text-muted-foreground">{distancePhrase(c.distanceM, units)}</span>
                  </Link>
                  <Button size="icon-xl" variant="default" aria-label={`Play guide for ${c.place.name}`} onClick={() => onPlay(c)}>
                    <Play aria-hidden />
                  </Button>
                </div>
              ))}
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
