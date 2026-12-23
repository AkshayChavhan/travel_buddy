import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { createHash } from "node:crypto";
import type { Place } from "@/lib/domain/place";
import { FAMOUS_FOR_MAX, NARRATION_LANGUAGES, PolishedNarrationSchema, type PolishedNarration } from "./narration-schema";

// One place in, three languages of guide-speak out. The request builder is
// shared by the direct call here and the batch job (11.4), so both send the
// same bytes and share the cached system prompt.

export const POLISH_MODEL = "claude-opus-5-6";
export const MAX_SOURCE_CHARS = 3_000;

// The voice. Frozen text, first in the request, cached across every place.
export const SYSTEM_PROMPT = `You write the spoken lines of Travel Buddy, an offline travel companion that tells a traveller in India what is famous around them while they drive or walk. Your words are read aloud by the phone's text-to-speech voice, so they must sound natural when spoken, never like an encyclopedia entry.

You receive one place: its name, type, structured facts and the text of its Wikipedia article (or a short description). Write three things, each in English, Hindi and Marathi:

1. famousFor: one sentence of at most 120 characters that answers "why would I care?" while driving past at 80 km/h. Lead with the most striking fact (age, scale, a story, a superlative). Do not start with the place name or with "This is"/"It is". No "located in".
2. teaser: two or three sentences, about twenty seconds spoken, for someone walking nearby who might stop. Add one concrete, memorable detail.
3. script: a 60 to 90 second narration (150 to 220 words) for someone standing at the place. Conversational, second person where natural, no bullet lists, no headings, no URLs, no "according to Wikipedia". Tell it like a good local guide: what it is, why it matters, one story or detail worth remembering, and a practical hint if the facts give one (timings, what to look for).

Rules:
- Use only facts present in the input. If the input is thin, say less; never invent dates, names, numbers or legends. Put anything you had to leave out in notes.
- Numbers that will be spoken: write years as digits (1892), other numbers in words up to twelve, digits above.
- Hindi and Marathi must be natural, idiomatic prose in Devanagari as a local guide would speak, not a literal translation of the English; keep proper names in their common local form. Use Devanagari punctuation (।).
- Keep the place name exactly as given when you use it.
- confidence: high if the source text covers the place well, medium if partly, low if you had almost nothing.`;

export type PolishInput = Pick<Place, "id" | "name" | "localName" | "category" | "facts" | "practical" | "en"> & {
  description?: string; // Wikipedia's short description
  sourceText: string; // Wikipedia intro or article text, English
  osmTags?: Record<string, string>;
};

/** The user message for one place: a fixed field order so identical places hash identically. */
export function buildUserMessage(p: PolishInput): string {
  const facts = Object.fromEntries(Object.entries(p.facts).filter(([, v]) => v !== undefined && v !== null && (Array.isArray(v) ? v.length : true)));
  const practical = Object.fromEntries(Object.entries(p.practical).filter(([, v]) => v));
  const body = {
    name: p.name,
    localName: p.localName ?? null,
    category: p.category,
    description: p.description ?? null,
    facts,
    practical,
    osmTags: pickTags(p.osmTags ?? {}),
    templateFamousFor: p.en.famousFor,
    sourceText: p.sourceText.length > MAX_SOURCE_CHARS ? `${p.sourceText.slice(0, MAX_SOURCE_CHARS)}…` : p.sourceText,
  };
  return `Place:\n${JSON.stringify(body, null, 2)}`;
}

const TAG_KEYS = ["historic", "tourism", "natural", "religion", "denomination", "start_date", "architect", "height", "ele", "opening_hours", "fee", "wheelchair", "operator"];
const pickTags = (tags: Record<string, string>) => Object.fromEntries(TAG_KEYS.filter((k) => tags[k]).map((k) => [k, tags[k]]));

/**
 * Hash of the place's identity and facts, stored with the narration. It leaves
 * the narration text out on purpose: after a polish the pack carries the
 * polished lines, and hashing them would mark every polished place stale.
 * A changed model, or --force, triggers a re-polish; an edited article alone
 * does not.
 */
export const inputHash = (p: PolishInput) =>
  createHash("sha256")
    .update(JSON.stringify({ id: p.id, name: p.name, localName: p.localName ?? null, category: p.category, facts: p.facts, practical: p.practical, description: p.description ?? null }))
    .digest("hex")
    .slice(0, 16);

export function buildPolishParams(p: PolishInput): Anthropic.MessageCreateParamsNonStreaming {
  return {
    model: POLISH_MODEL,
    max_tokens: 6_000, // three languages × three fields; the script alone is ~300 tokens per language
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: buildUserMessage(p) }],
    output_config: { effort: "medium", format: zodOutputFormat(PolishedNarrationSchema) },
  };
}

// The slice of the SDK client the polish needs, so tests can pass a fake.
export type ParseResult = { stop_reason: string | null; parsed_output: PolishedNarration | null; usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } };
export type PolishClient = { messages: { parse: (params: Anthropic.MessageCreateParamsNonStreaming) => Promise<ParseResult> } };

export type PolishOutcome = { narration: PolishedNarration; usage: ParseResult["usage"]; inputHash: string };

/** Direct (non-batch) polish of one place. Null when the model did not finish cleanly. */
export async function polishPlace(client: PolishClient, p: PolishInput): Promise<PolishOutcome | null> {
  const res = await client.messages.parse(buildPolishParams(p));
  // Anything but a natural end (max_tokens, refusal, schema_enforcement_failed) is discarded, never stored.
  if (res.stop_reason !== "end_turn" || !res.parsed_output) return null;
  return { narration: tidy(res.parsed_output), usage: res.usage, inputHash: inputHash(p) };
}

/** Post-checks the schema cannot express: trim, cap famousFor, strip stray quotes. */
export function tidy(n: PolishedNarration): PolishedNarration {
  const out = { ...n };
  for (const lang of NARRATION_LANGUAGES) {
    const l = { ...n[lang] };
    for (const k of ["famousFor", "teaser", "script"] as const) l[k] = l[k].replace(/\s+/g, " ").trim();
    if (l.famousFor.length > FAMOUS_FOR_MAX) l.famousFor = `${l.famousFor.slice(0, FAMOUS_FOR_MAX - 1).replace(/[,;:\s]+\S*$/, "")}…`;
    out[lang] = l;
  }
  return out;
}

/** Cost in USD at Opus 5.6 list prices; `batch` applies the 50% Batches discount. */
export function costUsd(u: ParseResult["usage"], batch = false): number {
  const inFresh = u.input_tokens;
  const inCached = u.cache_read_input_tokens ?? 0;
  const inWrite = u.cache_creation_input_tokens ?? 0;
  const usd = (inFresh * 4 + inCached * 0.4 + inWrite * 5 + u.output_tokens * 20) / 1_000_000;
  return batch ? usd / 2 : usd;
}
