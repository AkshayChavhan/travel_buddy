// User preferences (PLAN 7, Settings screen). Stored one row per key in the
// `settings` table so a single change does not rewrite everything.
export type Settings = {
  language: string; // narration language, BCP 47, e.g. "en", "hi"
  voiceByLang: Record<string, string | null>; // chosen speechSynthesis voice per language code; missing = system default
  rate: number; // speech speed 0.7..1.5
  verbosity: "brief" | "detailed";
  onPause: "hold" | "drop"; // what happens to queued announcements while paused
  categories: string[]; // categories to announce; empty = all
  units: "metric" | "imperial";
  lookaheadKm: number; // driving lookahead, 3..10
  muted: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  language: "en",
  voiceByLang: {},
  rate: 1.0,
  verbosity: "brief",
  onPause: "hold",
  categories: [],
  units: "metric",
  lookaheadKm: 5,
  muted: false,
};

/** The voice chosen for a language, or null for the system default. */
export const voiceFor = (settings: Settings, lang: string): string | null => settings.voiceByLang[lang] ?? null;
