import { inArray } from "drizzle-orm";
import type { Db } from "@/server/db";
import { narrations, type NarrationRow } from "@/server/db/schema";
import type { Place } from "@/lib/domain/place";
import { NARRATION_LANGUAGES, type PolishedNarration } from "./narration-schema";

// Polished lines live in the server database so a place is written once and
// reused by every pack that contains it.

export async function saveNarrations(db: Db, placeId: string, n: PolishedNarration, model: string, hash: string): Promise<void> {
  const now = new Date();
  for (const lang of NARRATION_LANGUAGES) {
    const row = { placeId, lang, famousFor: n[lang].famousFor, teaser: n[lang].teaser, script: n[lang].script, model, inputHash: hash, confidence: n.confidence, notes: n.notes, createdAt: now };
    await db.insert(narrations).values(row).onConflictDoUpdate({ target: [narrations.placeId, narrations.lang], set: { ...row } });
  }
}

export async function getNarrations(db: Db, placeIds: string[]): Promise<Map<string, NarrationRow[]>> {
  const out = new Map<string, NarrationRow[]>();
  for (let i = 0; i < placeIds.length; i += 500) {
    const rows = await db.select().from(narrations).where(inArray(narrations.placeId, placeIds.slice(i, i + 500)));
    for (const r of rows) out.set(r.placeId, [...(out.get(r.placeId) ?? []), r]);
  }
  return out;
}

/** The place with its template lines replaced by the polished ones, per language. */
export function applyNarrations(place: Place, rows: NarrationRow[] | undefined): Place {
  if (!rows?.length) return place;
  const next: Place = { ...place, translations: { ...place.translations } };
  for (const r of rows) {
    const text = { famousFor: r.famousFor.slice(0, 200), teaser: r.teaser, script: r.script };
    if (r.lang === "en") next.en = text;
    else next.translations[r.lang] = text;
  }
  return next;
}

/** Ids whose stored narration matches this input hash and model, i.e. nothing to do. */
export function alreadyPolished(rows: NarrationRow[] | undefined, hash: string, model: string): boolean {
  return Boolean(rows?.length === NARRATION_LANGUAGES.length && rows.every((r) => r.inputHash === hash && r.model === model));
}
