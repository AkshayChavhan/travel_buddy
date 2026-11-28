"use client";

import { useEffect, useState } from "react";
import { Download as DownloadIcon, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PackList } from "@/components/download/pack-list";
import { PlaceSearch } from "@/components/download/place-search";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSettings } from "@/lib/db/hooks";
import type { PackManifest } from "@/lib/domain/pack";
import type { GeoHit } from "@/lib/download/geocode";
import { requestAndDownload, start, type BuildRequest } from "@/lib/download/manager";
import { estimatePlaces, REGION_PRESETS } from "@/lib/download/regions";
import { requestPersistence } from "@/lib/download/storage";
import { useGate } from "@/lib/account/gate";

type Busy = { key: string; stage: "building" | "downloading" } | null;

export default function DownloadPage() {
  const { settings } = useSettings();
  const languages = settings.language === "en" ? ["en"] : ["en", settings.language];
  const [popular, setPopular] = useState<PackManifest[] | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const gate = useGate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/packs").then((r) => (r.ok ? r.json() : [])).then(setPopular).catch(() => setPopular([]));
  }, []);

  const build = (key: string, req: BuildRequest) =>
    run(key, async () => {
      await requestPersistence(); // first real download: ask the browser to keep our data
      await requestAndDownload({ ...req, languages }, (stage) => setBusy({ key, stage }));
    });

  const run = async (key: string, fn: () => Promise<void>) => {
    if (!gate.require("/download")) return; // sign in, or an active trial/plan (PLAN 6A.1)
    setError(null);
    setBusy({ key, stage: "building" });
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <main className="flex flex-1 flex-col gap-4">
      <PageHeader title="Download" subtitle="Save a region or a route to your phone before the trip. Works offline afterwards." />
      {error ? <p role="alert" className="mx-4 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p> : null}
      <div className="px-4">
        <h2 className="mb-2 text-lg font-semibold">On this phone</h2>
        <PackList />
      </div>
      <Tabs defaultValue="region" className="px-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="popular">Popular</TabsTrigger>
          <TabsTrigger value="region">Region</TabsTrigger>
          <TabsTrigger value="trip">Trip</TabsTrigger>
          <TabsTrigger value="city">City</TabsTrigger>
        </TabsList>

        <TabsContent value="popular" className="flex flex-col gap-3 pt-3">
          {popular === null ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
          {popular?.length === 0 ? <p className="text-sm text-muted-foreground">No packs built yet. Pick a region or a trip.</p> : null}
          {popular?.map((m) => (
            <PackCard key={m.id} title={m.name} hint={`${m.placeCount} places · ${(m.sizeBytes / 1024).toFixed(0)} kB · ${m.languages.join(", ")}`} busy={busy?.key === m.id ? busy.stage : null} onClick={() => run(m.id, () => start(m))} />
          ))}
        </TabsContent>

        <TabsContent value="region" className="flex flex-col gap-3 pt-3">
          {REGION_PRESETS.map((r) => (
            <PackCard key={r.id} title={r.name} hint={`${r.hint} · about ${estimatePlaces(r.bbox)} places`} busy={busy?.key === r.id ? busy.stage : null} onClick={() => build(r.id, { type: "region", name: r.name, bbox: r.bbox })} />
          ))}
        </TabsContent>

        <TabsContent value="trip" className="pt-3">
          <TripForm busy={busy?.key === "trip" ? busy.stage : null} onSubmit={(from, to, bufferKm) => build("trip", { type: "corridor", name: `${short(from.name)} to ${short(to.name)}`, from: [from.lng, from.lat], to: [to.lng, to.lat], bufferKm })} />
        </TabsContent>

        <TabsContent value="city" className="pt-3">
          <CityForm busy={busy?.key === "city" ? busy.stage : null} onSubmit={(city, radiusKm) => build("city", { type: "city", name: short(city.name), center: [city.lng, city.lat], radiusKm })} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

const short = (name: string) => name.split(",")[0];

function PackCard({ title, hint, busy, onClick }: { title: string; hint: string; busy: "building" | "downloading" | null; onClick: () => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{hint}</CardDescription>
      </CardHeader>
      <CardContent>
        <BusyButton busy={busy} onClick={onClick} label="Download" />
      </CardContent>
    </Card>
  );
}

function BusyButton({ busy, onClick, label }: { busy: "building" | "downloading" | null; onClick: () => void; label: string }) {
  return (
    <Button size="lg" onClick={onClick} disabled={busy !== null} className="min-w-40">
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <DownloadIcon aria-hidden />}
      {busy === "building" ? "Preparing on server…" : busy === "downloading" ? "Downloading…" : label}
    </Button>
  );
}

function TripForm({ busy, onSubmit }: { busy: "building" | "downloading" | null; onSubmit: (from: GeoHit, to: GeoHit, bufferKm: number) => void }) {
  const [from, setFrom] = useState<GeoHit | null>(null);
  const [to, setTo] = useState<GeoHit | null>(null);
  const [bufferKm, setBufferKm] = useState(15);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (from && to) onSubmit(from, to, bufferKm);
      }}
    >
      <PlaceSearch id="from" label="From" placeholder="Pune" value={from} onChange={setFrom} />
      <PlaceSearch id="to" label="To" placeholder="Goa" value={to} onChange={setTo} />
      <div className="flex flex-col gap-3">
        <Label htmlFor="buffer">Places up to {bufferKm} km from the road</Label>
        <Slider id="buffer" min={5} max={30} step={5} value={bufferKm} onValueChange={(v) => setBufferKm(Array.isArray(v) ? v[0] : v)} aria-label="Corridor width" />
      </div>
      <p className="text-sm text-muted-foreground">The server finds the driving route, collects every notable place along it, and sends the pack. A long route can take a few minutes to prepare.</p>
      <Button size="lg" type="submit" disabled={!from || !to || busy !== null}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <DownloadIcon aria-hidden />}
        {busy === "building" ? "Preparing on server…" : busy === "downloading" ? "Downloading…" : "Download this trip"}
      </Button>
    </form>
  );
}

function CityForm({ busy, onSubmit }: { busy: "building" | "downloading" | null; onSubmit: (city: GeoHit, radiusKm: number) => void }) {
  const [city, setCity] = useState<GeoHit | null>(null);
  const [radiusKm, setRadiusKm] = useState(5);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (city) onSubmit(city, radiusKm);
      }}
    >
      <PlaceSearch id="city" label="City or town" placeholder="Lonavala" value={city} onChange={setCity} />
      <div className="flex flex-col gap-3">
        <Label htmlFor="radius">Everything within {radiusKm} km</Label>
        <Slider id="radius" min={2} max={20} step={1} value={radiusKm} onValueChange={(v) => setRadiusKm(Array.isArray(v) ? v[0] : v)} aria-label="Radius" />
      </div>
      <Button size="lg" type="submit" disabled={!city || busy !== null}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <DownloadIcon aria-hidden />}
        {busy === "building" ? "Preparing on server…" : busy === "downloading" ? "Downloading…" : "Download city walk"}
      </Button>
    </form>
  );
}
