"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./index";
import { getSettings, setSetting } from "./queries";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/domain/settings";

// Live view of the settings table: re-renders when any row changes, from this
// tab or another. Returns defaults until IndexedDB has answered, so the UI
// never has to handle "undefined".
export function useSettings(): { settings: Settings; loaded: boolean } {
  const settings = useLiveQuery(() => getSettings(db), []);
  return { settings: settings ?? DEFAULT_SETTINGS, loaded: settings !== undefined };
}

export function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  return setSetting(db, key, value);
}
