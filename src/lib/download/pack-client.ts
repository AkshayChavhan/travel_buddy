import type { TravelBuddyDB } from "@/lib/db/schema";
import { PackManifestSchema, type Pack, type PackManifest } from "@/lib/domain/pack";
import { PlaceSchema, type Place } from "@/lib/domain/place";

// Downloads a pack to the phone: manifest first, then chunks of 500 places,
// each written to IndexedDB as it arrives. Progress lives in the `packs` row
// (chunksDone), so a dropped connection or a closed app resumes where it
// stopped instead of starting over (PLAN 4.5, 6).

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type DownloadProgress = { packId: string; chunksDone: number; chunkCount: number; placesDone: number; status: Pack["status"] };

export type DownloadOptions = {
  fetch?: FetchLike;
  signal?: AbortSignal; // pause = abort; the row keeps chunksDone
  onProgress?: (p: DownloadProgress) => void;
  baseUrl?: string; // "" in the app (same origin), a full origin in tests
};

export class DownloadError extends Error {
  constructor(message: string, readonly retryable: boolean) {
    super(message);
  }
}

/** Fetch a manifest by pack id and record it as a pending download. */
export async function fetchManifest(packId: string, opts: DownloadOptions = {}): Promise<PackManifest> {
  const fetchFn = opts.fetch ?? fetch;
  const res = await fetchFn(`${opts.baseUrl ?? ""}/api/packs/${encodeURIComponent(packId)}`, { signal: opts.signal });
  if (res.status === 404) throw new DownloadError("This pack does not exist on the server.", false);
  if (res.status === 409) throw new DownloadError("The pack is still being built. Try again in a minute.", true);
  if (!res.ok) throw new DownloadError(`Server error (${res.status}).`, true);
  const parsed = PackManifestSchema.safeParse(await res.json());
  if (!parsed.success) throw new DownloadError("The server sent an unreadable manifest.", false);
  return parsed.data;
}

/**
 * Download (or resume) a pack. Safe to call again after a failure or abort:
 * it reads chunksDone from the stored row and continues from there.
 */
export async function downloadPack(db: TravelBuddyDB, manifest: PackManifest, opts: DownloadOptions = {}): Promise<Pack> {
  const fetchFn = opts.fetch ?? fetch;
  const existing = await db.packs.get(manifest.id);
  // A newer version on the server means the old chunks are stale: start over.
  const resume = existing && existing.version === manifest.version && existing.status !== "ready" ? existing.chunksDone : 0;
  let pack: Pack = { ...manifest, status: "downloading", chunksDone: resume, downloadedAt: existing?.downloadedAt };
  await db.packs.put(pack);
  const report = () => opts.onProgress?.({ packId: pack.id, chunksDone: pack.chunksDone, chunkCount: pack.chunkCount, placesDone: Math.min(pack.placeCount, pack.chunksDone * 500), status: pack.status });
  report();

  try {
    for (let n = pack.chunksDone; n < manifest.chunkCount; n++) {
      if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const res = await fetchFn(`${opts.baseUrl ?? ""}/api/packs/${encodeURIComponent(manifest.id)}/chunks/${n}`, { signal: opts.signal });
      if (!res.ok) throw new DownloadError(`Chunk ${n + 1} of ${manifest.chunkCount} failed (${res.status}).`, res.status >= 500 || res.status === 429);
      const rows = (await res.json()) as unknown[];
      const places: Place[] = [];
      for (const r of rows) {
        const p = PlaceSchema.safeParse(r);
        if (p.success) places.push(p.data); // one bad row must not sink the pack
      }
      // Merge packIds with any copy another pack already stored (shared places).
      await db.transaction("rw", db.places, db.packs, async () => {
        const ids = places.map((p) => p.id);
        const have = new Map((await db.places.bulkGet(ids)).filter((x): x is Place => !!x).map((x) => [x.id, x]));
        await db.places.bulkPut(places.map((p) => {
          const prev = have.get(p.id);
          const packIds = prev ? [...new Set([...prev.packIds, ...p.packIds, manifest.id])] : [...new Set([...p.packIds, manifest.id])];
          return { ...p, packIds };
        }));
        pack = { ...pack, chunksDone: n + 1 };
        await db.packs.put(pack);
      });
      report();
    }
    pack = { ...pack, status: "ready", downloadedAt: new Date().toISOString(), error: undefined };
    await db.packs.put(pack);
    report();
    return pack;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      pack = { ...pack, status: "paused" };
    } else {
      pack = { ...pack, status: "error", error: e instanceof Error ? e.message : String(e) };
    }
    await db.packs.put(pack);
    report();
    throw e;
  }
}

/** Remove a pack and the places only it contributed (shared places stay). */
export async function removePack(db: TravelBuddyDB, packId: string): Promise<void> {
  const { deletePack } = await import("@/lib/db/queries");
  await deletePack(db, packId);
}
