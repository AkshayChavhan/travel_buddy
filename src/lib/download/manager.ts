"use client";

import { db } from "@/lib/db";
import type { PackManifest } from "@/lib/domain/pack";
import { downloadPack, fetchManifest, removePack, DownloadError } from "./pack-client";
import { imagesToWarm, warmImages } from "./images";
import { warmMapAssets } from "@/lib/map/assets";
import { downloadPackTiles } from "@/lib/map/tile-download";
import { removePackTiles } from "@/lib/map/tile-store";

// Page-wide download manager: one AbortController per running download so
// the UI can pause, and a "build then download" flow for new packs. Progress
// is read by the UI straight from the packs table (useLiveQuery), so this
// module keeps almost no state.

const running = new Map<string, AbortController>();

export type BuildRequest =
  | { type: "region"; name: string; bbox: [number, number, number, number]; languages?: string[] }
  | { type: "corridor"; name?: string; from: [number, number]; to: [number, number]; bufferKm?: number; languages?: string[] }
  | { type: "city"; name: string; center: [number, number]; radiusKm?: number; languages?: string[] };

/** Ask the server for a pack (built or reused), then download it. */
export async function requestAndDownload(req: BuildRequest, onStage?: (stage: "building" | "downloading") => void): Promise<void> {
  onStage?.("building");
  const path = req.type === "region" ? "/api/packs/region" : req.type === "corridor" ? "/api/packs/corridor" : "/api/packs/city";
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(req) });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new DownloadError(body.error ?? `The server could not build this pack (${res.status}).`, res.status >= 500);
  }
  const { manifest } = (await res.json()) as { manifest: PackManifest };
  onStage?.("downloading");
  await start(manifest);
}

export async function start(manifest: PackManifest): Promise<void> {
  if (running.has(manifest.id)) return;
  const ac = new AbortController();
  running.set(manifest.id, ac);
  try {
    await downloadPack(db, manifest, { signal: ac.signal });
    // Map tiles next (topic 09): the pack is already usable for the guide,
    // the map fills in as they arrive. Pause aborts this too; Resume skips
    // what is stored.
    await downloadPackTiles(db, manifest, { signal: ac.signal });
    void warmMapAssets(fetch, ac.signal);
    // Photos of the important places, so the detail screen works offline too.
    const places = await db.places.where("packIds").equals(manifest.id).toArray();
    void warmImages(imagesToWarm(places), { signal: ac.signal });
  } catch (e) {
    if (!(e instanceof DOMException && e.name === "AbortError")) throw e;
  } finally {
    running.delete(manifest.id);
  }
}

export function pause(packId: string) {
  running.get(packId)?.abort();
}

export async function resume(packId: string): Promise<void> {
  const manifest = await fetchManifest(packId);
  await start(manifest);
}

export async function remove(packId: string): Promise<void> {
  pause(packId);
  await removePackTiles(db, packId);
  await removePack(db, packId);
}

export const isRunning = (packId: string) => running.has(packId);
