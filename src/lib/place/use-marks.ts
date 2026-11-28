"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { markedIds, markedPlaces, toggleMark, type MarkKind } from "./marks";

export function useMark(placeId: string) {
  const mark = useLiveQuery(() => db.marks.get(placeId), [placeId]);
  return {
    saved: Boolean(mark?.savedAt),
    visited: Boolean(mark?.visitedAt),
    toggle: (kind: MarkKind) => toggleMark(db, placeId, kind),
  };
}

export function useMarkedPlaces(kind: MarkKind) {
  return useLiveQuery(() => markedPlaces(db, kind), [kind]);
}

export function useMarkedIds(kind: MarkKind) {
  return useLiveQuery(() => markedIds(db, kind), [kind]);
}
