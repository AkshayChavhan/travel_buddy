import { z } from "zod";

// What Claude must return for one place. Plain strings and one enum only:
// structured outputs accept a subset of JSON Schema, and length rules are
// easier to state in the prompt and check afterwards than to encode.

export const NARRATION_LANGUAGES = ["en", "hi", "mr"] as const;
export type NarrationLanguage = (typeof NARRATION_LANGUAGES)[number];

const LangNarration = z.object({
  famousFor: z.string().describe("One sentence, at most 120 characters, spoken while driving past: what this place is famous for."),
  teaser: z.string().describe("Two or three sentences, about twenty seconds spoken, for a traveller walking nearby."),
  script: z.string().describe("A 60 to 90 second spoken narration (150 to 220 words), conversational, no lists, no headings."),
});

export const PolishedNarrationSchema = z.object({
  en: LangNarration,
  hi: LangNarration.describe("Natural Hindi in Devanagari, not a word-for-word translation."),
  mr: LangNarration.describe("Natural Marathi in Devanagari, not a word-for-word translation."),
  confidence: z.enum(["high", "medium", "low"]).describe("high when the source text covers the place well; low when it was thin or ambiguous."),
  notes: z.string().describe("Anything left out for lack of sources, or empty."),
});

export type PolishedNarration = z.infer<typeof PolishedNarrationSchema>;

export const FAMOUS_FOR_MAX = 140; // the prompt asks for 120; a little slack before the line is trimmed
