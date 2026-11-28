"use client";

import { useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { ENTITLEMENT_KV_KEY, readEntitlement, refreshEntitlement, type PhoneEntitlement } from "./entitlement";

// Live entitlement for screens: re-verifies when the stored token changes,
// and refreshes from the server once per mount when online.
export function useEntitlement(): { entitlement: PhoneEntitlement; loaded: boolean } {
  const token = useLiveQuery(() => db.kv.get(ENTITLEMENT_KV_KEY), []);
  const entitlement = useLiveQuery(() => readEntitlement(db), [token?.updatedAt]);
  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.onLine) void refreshEntitlement(db);
  }, []);
  return { entitlement: entitlement ?? { kind: "anonymous" }, loaded: entitlement !== undefined };
}
