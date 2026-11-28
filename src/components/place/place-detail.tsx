"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/lib/db/hooks";
import type { Place } from "@/lib/domain/place";
import { distancePhrase } from "@/lib/engine/phrase";
import { CATEGORY_LABELS, compassPoint } from "@/lib/place/nearby";
import { narrationIn } from "@/lib/place/narration";
import { useNearby, usePlace } from "@/lib/place/use-place";
import { useMapStore } from "@/lib/map/map-store";
import { LazyMap } from "@/components/map/lazy-map";
import { MarkButtons } from "./mark-buttons";
import { PhotoStrip } from "./photo-strip";
import { PlayButton } from "./play-button";

export function PlaceDetail({ id }: { id: string }) {
  const place = usePlace(id);
  const { settings } = useSettings();
  if (place === undefined) return <DetailSkeleton />;
  if (place === null) return <NotOnPhone id={id} />;
  const n = narrationIn(place, settings.language);
  const facts = factRows(place);
  const practical = practicalRows(place);

  return (
    <main className="flex flex-1 flex-col">
      <div className="relative">
        <PhotoStrip urls={place.images} alt={place.name} />
        <BackButton className="absolute top-[calc(0.5rem+env(safe-area-inset-top))] left-2" />
      </div>

      <header className="flex flex-col gap-2 px-4 pt-4">
        <Badge variant="secondary" className="w-fit">{CATEGORY_LABELS[place.category]}</Badge>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight">{place.name}</h1>
        {place.localName && place.localName !== place.name ? <p className="text-lg text-muted-foreground">{place.localName}</p> : null}
      </header>

      <section className="flex flex-col gap-3 px-4 pt-4" aria-labelledby="famous-for">
        <h2 id="famous-for" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Famous for</h2>
        <p className="text-xl leading-snug">{n.famousFor}</p>
        {n.teaser && n.teaser !== n.famousFor ? <p className="text-muted-foreground">{n.teaser}</p> : null}
        <PlayButton place={place} kind="full" size="large" />
        <MarkButtons placeId={place.id} />
      </section>

      {facts.length > 0 ? (
        <section className="px-4 pt-6" aria-labelledby="facts">
          <h2 id="facts" className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Facts</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-secondary p-3">
            {facts.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {practical.length > 0 ? (
        <section className="px-4 pt-6" aria-labelledby="practical">
          <h2 id="practical" className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Practical</h2>
          <dl className="flex flex-col divide-y rounded-lg border">
            {practical.map(([k, v, href]) => (
              <div key={k} className="flex items-start justify-between gap-4 px-3 py-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium">
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
                      {v} <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  ) : v}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {n.script && n.script !== n.teaser ? (
        <section className="px-4 pt-6" aria-labelledby="story">
          <h2 id="story" className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">The story</h2>
          <p className="whitespace-pre-line leading-relaxed">{n.script}</p>
        </section>
      ) : null}

      <MiniMap place={place} />
      <NearbyList place={place} units={settings.units} />
      <Sources place={place} />
    </main>
  );
}

// A still map with the place pinned; tapping opens the Map tab on it.
function MiniMap({ place }: { place: Place }) {
  const router = useRouter();
  const setFocus = useMapStore((s) => s.setFocus);
  const open = () => {
    setFocus({ center: [place.lng, place.lat], zoom: 15, placeId: place.id });
    router.push("/map");
  };
  return (
    <section className="px-4 pt-6" aria-labelledby="where">
      <h2 id="where" className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Where</h2>
      <button type="button" onClick={open} className="relative block h-44 w-full overflow-hidden rounded-lg border" aria-label={`Open ${place.name} on the map`}>
        <LazyMap className="absolute inset-0" places={[place]} focus={{ center: [place.lng, place.lat], zoom: 13 }} selectedId={place.id} interactive={false} />
        <span className="pointer-events-none absolute right-2 bottom-2 rounded-md bg-background/90 px-2 py-1 text-xs font-medium shadow">Open map</span>
      </button>
      <p className="mt-1 text-[11px] text-muted-foreground">Map © OpenMapTiles, data © OpenStreetMap contributors, tiles by OpenFreeMap</p>
    </section>
  );
}

function NearbyList({ place, units }: { place: Place; units: "metric" | "imperial" }) {
  const nearby = useNearby(place, 5_000, place.id);
  if (!nearby || nearby.length === 0) return null;
  return (
    <section className="px-4 pt-6" aria-labelledby="nearby">
      <h2 id="nearby" className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Nearby</h2>
      <ul className="flex flex-col divide-y rounded-lg border">
        {nearby.slice(0, 8).map((x) => (
          <li key={x.place.id}>
            <Link href={`/place/${encodeURIComponent(x.place.id)}`} className="flex min-h-14 items-center justify-between gap-3 px-3 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{x.place.name}</span>
                <span className="text-sm text-muted-foreground">{CATEGORY_LABELS[x.place.category]}</span>
              </span>
              <span className="shrink-0 text-right text-sm text-muted-foreground">
                {distancePhrase(x.distanceM, units)} {compassPoint(x.bearingDeg)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Required by the licences of the data this app is built on: Wikipedia text
// is CC BY-SA 4.0, OpenStreetMap data is ODbL, Wikidata is CC0 (credit is
// still good manners). Shown on every place, linking to the exact source.
function Sources({ place }: { place: Place }) {
  const s = place.sources;
  const links: Array<[string, string, string]> = [];
  if (s.wikipedia) links.push(["Wikipedia", s.wikipedia, "text, CC BY-SA 4.0"]);
  if (s.wikidata) links.push(["Wikidata", `https://www.wikidata.org/wiki/${s.wikidata}`, "facts, CC0"]);
  if (s.osm) links.push(["OpenStreetMap", `https://www.openstreetmap.org/${s.osm}`, "location, © OpenStreetMap contributors, ODbL"]);
  return (
    <footer className="px-4 pt-8 pb-4 text-xs text-muted-foreground">
      <p>
        Sources:{" "}
        {links.map(([name, href, note], i) => (
          <span key={name}>
            {i > 0 ? " · " : ""}
            <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{name}</a> ({note})
          </span>
        ))}
        {place.images.length > 0 ? " · Photos from Wikimedia Commons" : ""}
        {links.length === 0 && place.images.length === 0 ? "pack data" : ""}
      </p>
    </footer>
  );
}

function BackButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <Button
      size="icon-lg"
      variant="secondary"
      className={`rounded-full bg-background/80 backdrop-blur ${className ?? ""}`}
      aria-label="Back"
      // A detail page is usually reached from Nearby or the guide; going
      // back in history returns there. Opened directly, fall back to Nearby.
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/nearby"))}
    >
      <ArrowLeft aria-hidden />
    </Button>
  );
}

function NotOnPhone({ id }: { id: string }) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-[calc(1rem+env(safe-area-inset-top))]">
      <BackButton />
      <h1 className="text-2xl font-semibold">Not on this phone</h1>
      <p className="text-muted-foreground">
        This place is not in any downloaded pack. It may have been removed with a pack, or the link is from another device.
      </p>
      <p className="text-xs text-muted-foreground">Place id: {id}</p>
      <Link href="/download" className={buttonVariants({ size: "lg", className: "w-fit" })}>Download a pack</Link>
    </main>
  );
}

function DetailSkeleton() {
  return (
    <main className="flex flex-1 flex-col gap-4" aria-busy="true" aria-label="Loading place">
      <Skeleton className="h-56 w-full rounded-none" />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-14 w-full" />
      </div>
    </main>
  );
}

function factRows(p: Place): Array<[string, string]> {
  const f = p.facts;
  const rows: Array<[string, string | undefined]> = [
    ["Built", f.built],
    ["By", f.by],
    ["Style", f.style],
    ["Religion", f.religion],
    ["Heritage", f.heritage?.join(", ")],
    ["Area", f.area],
    ["Elevation", f.elevation],
  ];
  return rows.filter((r): r is [string, string] => Boolean(r[1]));
}

function practicalRows(p: Place): Array<[string, string, string?]> {
  const q = p.practical;
  // Packs built so far fall back to the Wikipedia article as "website";
  // that link already sits in Sources, so it is not a website row.
  const website = q.website && q.website !== p.sources.wikipedia ? q.website : undefined;
  const rows: Array<[string, string | undefined, string?]> = [
    ["Hours", q.hours],
    ["Entry", q.fee],
    ["Best time", q.bestTime],
    ["Website", website ? hostOf(website) : undefined, website],
  ];
  return rows.filter((r): r is [string, string, string?] => Boolean(r[1]));
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
