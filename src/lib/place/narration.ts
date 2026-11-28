import type { Narration, Place } from "@/lib/domain/place";

// Which words to say about a place when the user asks for it directly (not
// the engine's drive-by sentence, which lives in engine/phrase.ts).

export type NarrationKind = "short" | "full";

/** The pack's text in `language`, or English when it has none. */
export function narrationIn(place: Place, language: string): Narration {
  return place.translations[language] ?? place.en;
}

/**
 * "short": a Play button in a list — name, famous for, teaser (~20 s).
 * "full": the detail page — everything the pack knows, script included.
 */
export function narrationText(place: Place, language: string, kind: NarrationKind): string {
  const n = narrationIn(place, language);
  const parts = kind === "short" ? [n.famousFor, n.teaser] : [n.famousFor, n.teaser, n.script];
  // Packs sometimes repeat the famous-for line inside the teaser; say it once.
  const unique = parts.filter((p, i) => p && parts.indexOf(p) === i);
  return `${place.name}. ${unique.join(" ")}`.trim();
}
