// Narration languages the app offers. `speechLang` is the BCP 47 tag handed to
// the speech engine (Indian English voices say place names better than US ones).
export type Language = { code: string; label: string; nativeLabel: string; speechLang: string };

export const LANGUAGES: Language[] = [
  { code: "en", label: "English", nativeLabel: "English", speechLang: "en-IN" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", speechLang: "hi-IN" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी", speechLang: "mr-IN" },
];

export const languageByCode = (code: string) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];

import type { Narration, Place } from "@/lib/domain/place";

/** The narration for `language`, or English when the pack has none, saying which it is. */
export function pickNarration(place: Pick<Place, "en" | "translations">, language: string): { narration: Narration; lang: string; fellBack: boolean } {
  const n = place.translations[language];
  if (n || language === "en") return { narration: n ?? place.en, lang: language, fellBack: false };
  return { narration: place.en, lang: "en", fellBack: true };
}

/** Spoken once per trip when a place has no text in the chosen language (PLAN 5.5.1). */
export const fallbackNotice = (language: string) => `This place has no ${languageByCode(language).label} narration yet, so here it is in English.`;
