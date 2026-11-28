"use client";

import { useEffect, useState } from "react";

// How much of the phone's storage the app uses and may use (PLAN 6, storage
// budget), and the request to keep it from being evicted under pressure.

export type StorageInfo = { usedBytes: number; quotaBytes: number; persisted: boolean | null; supported: boolean };

export async function readStorage(): Promise<StorageInfo> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) return { usedBytes: 0, quotaBytes: 0, persisted: null, supported: false };
  const est = await navigator.storage.estimate();
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : null;
  return { usedBytes: est.usage ?? 0, quotaBytes: est.quota ?? 0, persisted, supported: true };
}

/** Ask the browser to keep our data when storage runs low. Chrome grants it to installed apps; Safari ignores it. */
export async function requestPersistence(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) return false;
  return navigator.storage.persist();
}

export function useStorage(refreshKey?: unknown): StorageInfo | null {
  const [info, setInfo] = useState<StorageInfo | null>(null);
  useEffect(() => {
    let alive = true;
    readStorage().then((i) => alive && setInfo(i));
    return () => {
      alive = false;
    };
  }, [refreshKey]);
  return info;
}

export const formatBytes = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(0)} MB` : `${Math.max(1, Math.round(b / 1e3))} kB`);
