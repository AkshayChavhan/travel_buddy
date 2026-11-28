"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Cluster } from "@/lib/engine/cluster";
import type { Candidate } from "@/lib/engine/candidates";
import { directionPhrase, distancePhrase } from "@/lib/engine/phrase";

// "Several places coming up. Tap to choose." Big buttons, most important first.
export function ClusterSheet({ cluster, units, onChoose, onDismiss }: { cluster: Cluster | null; units: "metric" | "imperial"; onChoose: (c: Candidate) => void; onDismiss: () => void }) {
  return (
    <Sheet open={cluster !== null} onOpenChange={(open) => !open && onDismiss()}>
      <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{cluster ? `${cluster.members.length} places ${directionPhrase(cluster.relDeg)}` : ""}</SheetTitle>
          <SheetDescription>Tap one to hear about it, or swipe down to skip.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 pb-[env(safe-area-inset-bottom)]">
          {cluster?.members.map((c) => (
            <div key={c.place.id} className="flex gap-2">
              <Button size="xl" variant="secondary" className="h-auto flex-1 justify-start py-3 text-left" onClick={() => onChoose(c)}>
                <span className="flex flex-col">
                  <span className="text-lg">{c.place.name}</span>
                  <span className="text-sm font-normal text-muted-foreground">
                    <span className="capitalize">{c.place.category}</span> · {distancePhrase(c.distanceM, units)}
                  </span>
                </span>
              </Button>
              {/* The guide keeps running while the detail page is open; Back returns here. */}
              <Link href={`/place/${encodeURIComponent(c.place.id)}`} className={buttonVariants({ size: "icon-xl", variant: "outline", className: "h-auto" })} aria-label={`Details for ${c.place.name}`}>
                <Info aria-hidden />
              </Link>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
