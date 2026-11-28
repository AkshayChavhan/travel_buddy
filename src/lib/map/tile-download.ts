import type { TravelBuddyDB } from "@/lib/db/schema";
import type { Pack } from "@/lib/domain/pack";
import { getTileTemplate } from "./protocol";
import { putTile, tileKeysForPack } from "./tile-store";
import { tileKey, tileUrl, tilesForPack, type Tile } from "./tiles";

// Store the tiles a pack's area needs. Resumable (stored keys are skipped),
// abortable, tolerant of a few failed tiles.

export type TileProgress = { total: number; done: number; bytes: number };

export type TileDownloadOptions = {
  signal?: AbortSignal;
  fetch?: typeof fetch;
  concurrency?: number;
  onProgress?: (p: TileProgress) => void;
};

const PROGRESS_EVERY = 10; // tiles between pack-row writes

export async function downloadPackTiles(db: TravelBuddyDB, pack: Pick<Pack, "id" | "bbox">, opts: TileDownloadOptions = {}): Promise<TileProgress> {
  const fetchFn = opts.fetch ?? fetch;
  const all = tilesForPack(pack.bbox);
  const have = await tileKeysForPack(db, pack.id);
  const todo = all.filter((t) => !have.has(tileKey(t)));
  let bytes = 0;
  await db.tiles.where("packIds").equals(pack.id).each((t) => void (bytes += t.bytes));
  const progress: TileProgress = { total: all.length, done: have.size, bytes };
  await writeProgress(db, pack.id, progress);
  if (todo.length === 0) return progress;

  const template = await getTileTemplate(db, fetchFn);
  if (!template) throw new Error("Map tiles are unavailable: the tile source did not answer.");

  let i = 0;
  let sinceWrite = 0;
  const worker = async () => {
    while (i < todo.length && !opts.signal?.aborted) {
      const t = todo[i++];
      const data = await fetchTile(fetchFn, tileUrl(template, t), opts.signal);
      if (opts.signal?.aborted) return;
      if (data && data.byteLength > 0) {
        await putTile(db, tileKey(t), pack.id, data);
        progress.bytes += data.byteLength;
      }
      progress.done++;
      if (++sinceWrite >= PROGRESS_EVERY) {
        sinceWrite = 0;
        await writeProgress(db, pack.id, progress);
        opts.onProgress?.({ ...progress });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.concurrency ?? 6, todo.length) }, worker));
  await writeProgress(db, pack.id, progress);
  opts.onProgress?.({ ...progress });
  return progress;
}

/** One tile's bytes; null for "nothing here" (204/404) or after a failed retry. */
async function fetchTile(fetchFn: typeof fetch, url: string, signal?: AbortSignal): Promise<Uint8Array | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchFn(url, { signal });
      if (res.status === 204 || res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      if (attempt === 1) return null; // skip this tile rather than fail the pack
    }
  }
  return null;
}

async function writeProgress(db: TravelBuddyDB, packId: string, p: TileProgress) {
  await db.packs.update(packId, { tilesTotal: p.total, tilesDone: p.done, tilesBytes: p.bytes });
}

export const tileCountForPack = (pack: Pick<Pack, "bbox">): number => tilesForPack(pack.bbox).length;
export type { Tile };
