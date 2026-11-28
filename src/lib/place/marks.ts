import type { Mark, TravelBuddyDB } from "@/lib/db/schema";
import type { Place } from "@/lib/domain/place";

// Saved and visited marks. A mark with neither timestamp is removed, so the
// table only holds places the user cares about.

export type MarkKind = "savedAt" | "visitedAt";

export async function toggleMark(db: TravelBuddyDB, placeId: string, kind: MarkKind): Promise<boolean> {
  return db.transaction("rw", db.marks, async () => {
    const now = new Date().toISOString();
    const cur = (await db.marks.get(placeId)) ?? { placeId, updatedAt: now };
    const next: Mark = { ...cur, updatedAt: now };
    const on = !cur[kind];
    if (on) next[kind] = now;
    else delete next[kind];
    if (!next.savedAt && !next.visitedAt) await db.marks.delete(placeId);
    else await db.marks.put(next);
    return on;
  });
}

/** Marked places joined with their place rows, newest mark first. Places no longer on the phone are skipped. */
export async function markedPlaces(db: TravelBuddyDB, kind: MarkKind): Promise<Array<{ mark: Mark; place: Place }>> {
  const marks = await db.marks.where(kind).above("").reverse().sortBy(kind);
  const places = await db.places.bulkGet(marks.map((m) => m.placeId));
  const out: Array<{ mark: Mark; place: Place }> = [];
  marks.forEach((mark, i) => {
    const place = places[i];
    if (place) out.push({ mark, place });
  });
  return out;
}

export async function markedIds(db: TravelBuddyDB, kind: MarkKind): Promise<Set<string>> {
  return new Set((await db.marks.where(kind).above("").primaryKeys()) as string[]);
}
