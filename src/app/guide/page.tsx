"use client";

import Link from "next/link";
import { ArrowLeft, Compass, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnnouncementCard } from "@/components/guide/announcement-card";
import { ClusterSheet } from "@/components/guide/cluster-sheet";
import { ControlBar } from "@/components/guide/control-bar";
import { NearbySheet } from "@/components/guide/nearby-sheet";
import { useSettings } from "@/lib/db/hooks";
import { useGuideSession } from "@/lib/guide/use-session";
import { useGuideStore } from "@/lib/store/guide-store";
import { demoGeoSource, loadDemoPack } from "@/lib/demo/demo-drive";
import { useGate } from "@/lib/account/gate";

export default function GuidePage() {
  const g = useGuideSession();
  const gate = useGate();
  const { settings } = useSettings();
  const speedKmh = g.estimate?.speedMps != null ? Math.round(g.estimate.speedMps * 3.6) : null;
  const next = g.candidates.find((c) => c.place.id !== g.current?.placeId && c.place.id !== g.last?.placeId) ?? null;

  const startDemo = async () => {
    await loadDemoPack();
    await g.start(demoGeoSource());
  };

  if (g.session === "idle" || g.session === "starting") {
    return (
      <main className="flex min-h-dvh flex-col gap-6 px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-8">
        <Link href="/" className="flex h-12 items-center gap-2 text-muted-foreground">
          <ArrowLeft aria-hidden /> Home
        </Link>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <Compass className="size-20 text-primary" aria-hidden />
          <h1 className="text-3xl font-semibold">Start the guide</h1>
          <p className="max-w-sm text-balance text-muted-foreground">
            The guide listens to your location and tells you what is famous ahead. Keep the phone on the dashboard with the screen on.
          </p>
          {g.error ? <p role="alert" className="rounded-lg bg-destructive/10 px-4 py-3 text-destructive">{g.error}</p> : null}
        </div>
        <div className="flex flex-col gap-3">
          <Button size="xl" className="w-full text-xl" onClick={() => gate.require("/guide") && void g.start()} disabled={g.session === "starting"}>
            <LocateFixed aria-hidden /> {g.session === "starting" ? "Starting…" : "Start guide"}
          </Button>
          <Button size="lg" variant="ghost" className="w-full" onClick={() => void startDemo()} disabled={g.session === "starting"}>
            Try a demo drive (Kamshet to Khandala, 10× speed)
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="dark flex min-h-dvh flex-col bg-black text-white">
      <header className="flex items-center justify-between px-4 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <ModeBadge mode={g.mode} paused={g.session === "paused"} />
        <span className="text-2xl font-semibold tabular-nums" aria-label="Speed">
          {speedKmh ?? "–"} <span className="text-sm font-normal text-white/60">km/h</span>
        </span>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center py-6">
        <AnnouncementCard current={g.current} last={g.last} next={next} units={settings.units} />
      </section>
      <ControlBar
        session={g.session}
        settings={settings}
        canRepeat={g.last !== null || g.current !== null}
        onPause={g.pause}
        onResume={g.resume}
        onStop={() => void g.stop()}
        onRepeat={g.repeat}
        onMore={g.more}
      />
      <ClusterSheet cluster={g.cluster} units={settings.units} onChoose={(c) => g.choose(c)} onDismiss={g.dismissCluster} />
      <NearbySheet nearby={g.nearby} units={settings.units} onPlay={(c) => g.choose(c)} onDismiss={() => useGuideStore.getState().showNearby(null)} />
    </main>
  );
}

function ModeBadge({ mode, paused }: { mode: string; paused: boolean }) {
  const label = paused ? "Paused" : mode === "driving" ? "Driving" : mode === "walking" ? "Walking" : "Stopped";
  const colour = paused ? "bg-amber-400 text-black" : mode === "driving" ? "bg-emerald-500 text-black" : mode === "walking" ? "bg-sky-400 text-black" : "bg-white/20 text-white";
  return <span className={`rounded-full px-3 py-1 text-sm font-semibold ${colour}`}>{label}</span>;
}
