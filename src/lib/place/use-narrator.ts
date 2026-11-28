"use client";

import { useMemo } from "react";
import { useSettings } from "@/lib/db/hooks";
import type { Place } from "@/lib/domain/place";
import { languageByCode } from "@/lib/i18n/languages";
import { getSpeaker } from "@/lib/voice/speaker";
import { narrationText, type NarrationKind } from "./narration";
import { Narrator, useNarratorStore } from "./narrator";

// The page's Narrator, bound to the user's language, voice and speed.
let instance: Narrator | null = null;
function getNarrator() {
  if (!instance) instance = new Narrator(getSpeaker());
  return instance;
}

export function useNarrator() {
  const { settings } = useSettings();
  const { state, placeId } = useNarratorStore();
  return useMemo(() => {
    const opts = { lang: languageByCode(settings.language).speechLang, voiceURI: settings.voiceURI, rate: settings.rate };
    return {
      state,
      placeId,
      isPlaying: (id: string) => placeId === id && state === "playing",
      isActive: (id: string) => placeId === id && state !== "idle",
      toggle: (place: Place, kind: NarrationKind) => getNarrator().toggle(place.id, narrationText(place, settings.language, kind), opts),
      stop: () => getNarrator().stop(),
    };
  }, [state, placeId, settings.language, settings.voiceURI, settings.rate]);
}
