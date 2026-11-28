"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useRouter } from "next/navigation";
import { Bookmark, LocateFixed, Map as MapIcon, Search } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { NearbyRow } from "@/components/place/nearby-row";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { db } from "@/lib/db";
import { useSettings } from "@/lib/db/hooks";
import { CATEGORIES, type Category } from "@/lib/domain/place";
import { CATEGORY_LABELS, groupByCategory } from "@/lib/place/nearby";
import { useMapStore, zoomForRadius } from "@/lib/map/map-store";
import { useNearbyPrefs, type ManualAnchor } from "@/lib/place/nearby-store";
import { useLocation } from "@/lib/place/use-location";
import { useMarkedIds } from "@/lib/place/use-marks";
import { useNearby } from "@/lib/place/use-place";

const RADII = [1_000, 2_000, 5_000, 10_000] as const;

export default function NearbyPage() {
  const { radiusM, query, category, savedOnly, manual, set } = useNearbyPrefs();
  const router = useRouter();
  const setFocus = useMapStore((s) => s.setFocus);
  const savedIds = useMarkedIds("savedAt");
  const loc = useLocation(manual);
  const { settings } = useSettings();
  const setRadiusM = (radiusM: number) => set({ radiusM });
  const setQuery = (query: string) => set({ query });
  const setCategory = (category: Category | null) => set({ category });
  const setManual = (anchor: ManualAnchor | null) => set({ manual: anchor });
  const packs = useLiveQuery(() => db.packs.where("status").equals("ready").toArray(), []);
  const all = useNearby(loc.pos, radiusM);

  // Chips reflect what is in range; the search box narrows within the chip.
  const counts = useMemo(() => {
    const m = new Map<Category, number>();
    for (const x of all ?? []) m.set(x.place.category, (m.get(x.place.category) ?? 0) + 1);
    // Same order as the sections below, not the order places were found in.
    return new Map(CATEGORIES.filter((c) => m.has(c)).map((c) => [c, m.get(c)!]));
  }, [all]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (all ?? []).filter(
      (x) =>
        (!savedOnly || savedIds?.has(x.place.id)) &&
        (!category || x.place.category === category) &&
        (!q || x.place.name.toLowerCase().includes(q) || x.place.localName?.toLowerCase().includes(q)),
    );
  }, [all, category, query, savedOnly, savedIds]);
  const groups = useMemo(() => groupByCategory(shown), [shown]);

  const km = radiusM / 1000;
  const subtitle =
    loc.status === "locating" ? "Finding where you are…"
    : loc.status === "ready" ? `Within ${km} km of you${loc.accuracyM ? ` · accurate to ${Math.round(loc.accuracyM)} m` : ""}`
    : loc.status === "manual" ? `Within ${km} km of ${loc.label}`
    : loc.status === "denied" ? "Location permission was refused."
    : "This device has no location service.";

  return (
    <main className="flex flex-1 flex-col gap-4 pb-6">
      <PageHeader title="Nearby" subtitle={subtitle} />

      {packs && packs.length === 0 ? (
        <Empty title="Nothing downloaded yet" body="Nearby works from the packs on this phone. Download a region or a trip first.">
          <Link href="/download" className={buttonVariants({ size: "lg" })}>Download a pack</Link>
        </Empty>
      ) : loc.pos === null ? (
        loc.status === "locating" ? null : (
          <Empty title="Browse a pack instead" body="Pick a pack to see what is around its most famous place, or try your location again.">
            <BrowsePack onPick={(pos, label) => setManual({ pos, label })} />
            <Button variant="outline" size="lg" onClick={() => setManual(null)}><LocateFixed aria-hidden /> Use my location</Button>
          </Empty>
        )
      ) : (
        <>
          <div className="flex flex-col gap-3 px-4">
            <Tabs value={String(radiusM)} onValueChange={(v) => setRadiusM(Number(v))}>
              <TabsList className="grid w-full grid-cols-4" aria-label="Radius">
                {RADII.map((r) => (
                  <TabsTrigger key={r} value={String(r)}>{r / 1000} km</TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" placeholder="Search by name" aria-label="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} className="h-10 pl-8" />
            </div>
            {counts.size > 1 || (savedIds?.size ?? 0) > 0 ? (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter by type">
                {(savedIds?.size ?? 0) > 0 ? (
                  <Toggle variant="outline" size="lg" className="shrink-0" pressed={savedOnly} onPressedChange={(on) => set({ savedOnly: on })} aria-label="Saved only">
                    <Bookmark aria-hidden /> Saved
                  </Toggle>
                ) : null}
                <Toggle variant="outline" size="lg" className="shrink-0" pressed={category === null} onPressedChange={() => setCategory(null)}>
                  All ({all?.length ?? 0})
                </Toggle>
                {[...counts.entries()].map(([c, n]) => (
                  <Toggle key={c} variant="outline" size="lg" className="shrink-0" pressed={category === c} onPressedChange={(on) => setCategory(on ? c : null)}>
                    {CATEGORY_LABELS[c]} ({n})
                  </Toggle>
                ))}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!loc.pos) return;
                  setFocus({ center: [loc.pos.lng, loc.pos.lat], zoom: zoomForRadius(radiusM), radiusM });
                  router.push("/map");
                }}
              >
                <MapIcon aria-hidden /> Show on map
              </Button>
              {loc.status === "manual" ? (
                <Button variant="ghost" size="sm" onClick={() => setManual(null)}><LocateFixed aria-hidden /> Use my location instead</Button>
              ) : null}
            </div>
          </div>

          {all && all.length === 0 ? (
            <Empty title={`Nothing within ${km} km`} body={radiusM < 10_000 ? "Try a wider radius, or download a pack for this area." : "No downloaded pack covers this area."} />
          ) : shown.length === 0 && all ? (
            <Empty title="No match" body="Nothing here matches that name and type." />
          ) : (
            <div className="flex flex-col gap-5 px-4">
              {groups.map((g) => (
                <section key={g.category} aria-labelledby={`cat-${g.category}`} className="flex flex-col gap-2">
                  <h2 id={`cat-${g.category}`} className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    {CATEGORY_LABELS[g.category]}
                  </h2>
                  <ul className="flex flex-col gap-2">
                    {g.items.map((x) => <NearbyRow key={x.place.id} item={x} units={settings.units} />)}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

// Anchor the list at a pack's most important place when there is no GPS.
function BrowsePack({ onPick }: { onPick: (pos: { lat: number; lng: number }, label: string) => void }) {
  const packs = useLiveQuery(() => db.packs.where("status").equals("ready").toArray(), []);
  const pick = async (packId: string, packName: string) => {
    const top = (await db.places.where("packIds").equals(packId).toArray()).sort((a, b) => b.score - a.score)[0];
    if (top) onPick({ lat: top.lat, lng: top.lng }, top.name);
    else onPick({ lat: 0, lng: 0 }, packName);
  };
  return (
    <div className="flex flex-col gap-2">
      {packs?.map((p) => (
        <Button key={p.id} variant="secondary" size="lg" className="justify-start" onClick={() => void pick(p.id, p.name)}>
          {p.name}
        </Button>
      ))}
    </div>
  );
}

function Empty({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}
