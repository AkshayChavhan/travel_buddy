"use client";

import { Bookmark, Check } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { useMark } from "@/lib/place/use-marks";

// Save and Visited toggles for one place; state comes live from the marks table.
export function MarkButtons({ placeId }: { placeId: string }) {
  const m = useMark(placeId);
  return (
    <div className="flex gap-2" role="group" aria-label="Your marks">
      <Toggle variant="outline" size="lg" className="h-11 flex-1 data-pressed:bg-primary data-pressed:text-primary-foreground" pressed={m.saved} onPressedChange={() => void m.toggle("savedAt")} aria-label={m.saved ? "Saved, tap to remove" : "Save"}>
        <Bookmark aria-hidden className={m.saved ? "fill-current" : ""} /> {m.saved ? "Saved" : "Save"}
      </Toggle>
      <Toggle variant="outline" size="lg" className="h-11 flex-1 data-pressed:bg-primary data-pressed:text-primary-foreground" pressed={m.visited} onPressedChange={() => void m.toggle("visitedAt")} aria-label={m.visited ? "Visited, tap to remove" : "Mark as visited"}>
        <Check aria-hidden /> {m.visited ? "Visited" : "Mark visited"}
      </Toggle>
    </div>
  );
}
