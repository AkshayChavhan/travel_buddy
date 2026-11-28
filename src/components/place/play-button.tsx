"use client";

import { Pause, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Place } from "@/lib/domain/place";
import type { NarrationKind } from "@/lib/place/narration";
import { useNarrator } from "@/lib/place/use-narrator";

// The one Play control used everywhere: lists get the compact icon, the
// detail page the big labelled version. Its state comes from the Narrator
// store, so pressing Play elsewhere flips this one back by itself.
export function PlayButton({ place, kind, size = "icon" }: { place: Place; kind: NarrationKind; size?: "icon" | "large" }) {
  const n = useNarrator();
  const playing = n.isPlaying(place.id);
  const active = n.isActive(place.id);
  if (size === "icon") {
    return (
      <Button
        size="icon-xl"
        variant={active ? "default" : "secondary"}
        aria-label={`${playing ? "Pause" : "Play"} guide for ${place.name}`}
        aria-pressed={active}
        onClick={() => n.toggle(place, kind)}
      >
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
      </Button>
    );
  }
  return (
    <div className="flex gap-2">
      <Button size="xl" className="flex-1 text-lg" onClick={() => n.toggle(place, kind)} aria-pressed={active}>
        {playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        {playing ? "Pause" : active ? "Resume" : "Play the story"}
      </Button>
      {active ? (
        <Button size="icon-xl" variant="outline" aria-label="Stop narration" onClick={n.stop}>
          <Square aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
