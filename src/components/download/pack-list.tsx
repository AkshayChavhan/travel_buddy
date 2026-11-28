"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Pause, Play, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/db";
import type { Pack } from "@/lib/domain/pack";
import { pause, remove, resume } from "@/lib/download/manager";
import { formatBytes, useStorage } from "@/lib/download/storage";

// Every pack on the phone with its state, driven live by the packs table.
// Shown at the top of the Download screen and, compactly, on Home.
export function PackList({ compact = false }: { compact?: boolean }) {
  const packs = useLiveQuery(() => db.packs.orderBy("id").toArray(), []);
  const storage = useStorage(packs?.length);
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
  const status =
    pack.status === "ready" ? `${pack.placeCount} places · ${formatBytes(pack.sizeBytes)} · ${pack.languages.join(", ")}`
    : pack.status === "downloading" ? `Downloading… ${pct}%`
    : pack.status === "paused" ? `Paused at ${pct}%`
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
            {pack.status === "downloading" ? (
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
      {pack.status !== "ready" ? <Progress value={pct} aria-label={`${pack.name} download progress`} /> : null}
    </div>
  );
}
