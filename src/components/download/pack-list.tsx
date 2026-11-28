"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Pause, Play, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/db";
import type { Pack } from "@/lib/domain/pack";
import { isRunning, pause, remove, resume } from "@/lib/download/manager";
import { formatBytes, useStorage } from "@/lib/download/storage";

// Every pack on the phone with its state, driven live by the packs table.
// Shown at the top of the Download screen and, compactly, on Home.
export function PackList({ compact = false }: { compact?: boolean }) {
  const packs = useLiveQuery(() => db.packs.orderBy("id").toArray(), []);
  // Re-read the meter whenever a chunk or a tile lands, not only when a pack appears.
  const storage = useStorage(packs?.map((p) => `${p.chunksDone}/${p.tilesDone ?? 0}`).join());
  if (!packs) return null;

  return (
    <section className="flex flex-col gap-3">
      {packs.length === 0 ? (
        <p className="text-sm text-muted-foreground">{compact ? "No packs downloaded yet." : "Nothing downloaded yet. Pick a region, a trip or a city below."}</p>
      ) : (
        packs.map((p) => <PackRow key={p.id} pack={p} compact={compact} />)
      )}
      {storage?.supported && !compact ? (
        <p className="text-xs text-muted-foreground">
          Storage: {formatBytes(storage.usedBytes)} used of {formatBytes(storage.quotaBytes)} available
          {storage.persisted === false ? " · the browser may clear this data when space runs low" : storage.persisted ? " · protected from automatic clean-up" : ""}
        </p>
      ) : null}
    </section>
  );
}

function PackRow({ pack, compact }: { pack: Pack; compact: boolean }) {
  const pct = pack.chunkCount ? Math.round((pack.chunksDone / pack.chunkCount) * 100) : 0;
  // Tiles arrive after the places; the pack is "ready" for the guide while
  // the map is still filling in, so the row says so rather than hiding it.
  const tilesPct = pack.tilesTotal ? Math.round(((pack.tilesDone ?? 0) / pack.tilesTotal) * 100) : null;
  const tilesBusy = pack.status === "ready" && tilesPct !== null && tilesPct < 100 && isRunning(pack.id);
  const tilesLine = pack.tilesTotal ? ` · map ${tilesPct === 100 ? `${pack.tilesTotal} tiles, ${formatBytes(pack.tilesBytes ?? 0)}` : `${tilesPct}%`}` : "";
  const status =
    tilesBusy ? `Downloading map… ${tilesPct}%`
    : pack.status === "ready" ? `${pack.placeCount} places · ${formatBytes(pack.sizeBytes)} · ${pack.languages.join(", ")}${tilesLine}`
    : pack.status === "downloading" ? `Downloading… ${pct}%`
    : pack.status === "paused" ? `Paused at ${pct}%${tilesLine}`
    : `Failed: ${pack.error ?? "unknown error"}`;
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{pack.name}</p>
          <p className="text-sm text-muted-foreground">{status}</p>
        </div>
        {!compact ? (
          <div className="flex shrink-0 gap-1">
            {pack.status === "downloading" || tilesBusy ? (
              <Button size="icon-lg" variant="ghost" aria-label={`Pause ${pack.name}`} onClick={() => pause(pack.id)}><Pause aria-hidden /></Button>
            ) : pack.status === "paused" ? (
              <Button size="icon-lg" variant="ghost" aria-label={`Resume ${pack.name}`} onClick={() => void resume(pack.id)}><Play aria-hidden /></Button>
            ) : pack.status === "error" ? (
              <Button size="icon-lg" variant="ghost" aria-label={`Retry ${pack.name}`} onClick={() => void resume(pack.id)}><RefreshCw aria-hidden /></Button>
            ) : null}
            <Button size="icon-lg" variant="ghost" aria-label={`Delete ${pack.name}`} onClick={() => confirm(`Delete "${pack.name}" from this phone?`) && void remove(pack.id)}><Trash2 aria-hidden /></Button>
          </div>
        ) : null}
      </div>
      {pack.status !== "ready" ? <Progress value={pct} aria-label={`${pack.name} download progress`} /> : tilesBusy ? <Progress value={tilesPct ?? 0} aria-label={`${pack.name} map download progress`} /> : null}
    </div>
  );
}
