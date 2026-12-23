"use client";

import { useMemo } from "react";
import { useSettings } from "@/lib/db/hooks";
import type { Place } from "@/lib/domain/place";
import { languageByCode, pickNarration } from "@/lib/i18n/languages";
import { voiceFor } from "@/lib/domain/settings";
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
    // The voice follows the language the text is actually in (English when
    // the pack has no Hindi for this place), never the setting alone.
    const optsFor = (place: Place) => {
      const { lang } = pickNarration(place, settings.language);
      return { lang: languageByCode(lang).speechLang, voiceURI: voiceFor(settings, lang), rate: settings.rate };
    };
    return {
      state,
      placeId,
      isPlaying: (id: string) => placeId === id && state === "playing",
      isActive: (id: string) => placeId === id && state !== "idle",
      toggle: (place: Place, kind: NarrationKind) => getNarrator().toggle(place.id, narrationText(place, settings.language, kind), optsFor(place)),
      stop: () => getNarrator().stop(),
    };
  }, [state, placeId, settings]);
}
