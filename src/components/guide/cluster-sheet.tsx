"use client";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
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
            <Button key={c.place.id} size="xl" variant="secondary" className="h-auto justify-start py-3 text-left" onClick={() => onChoose(c)}>
              <span className="flex flex-col">
                <span className="text-lg">{c.place.name}</span>
                <span className="text-sm font-normal text-muted-foreground capitalize">
                  {c.place.category} · {distancePhrase(c.distanceM, units)}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
