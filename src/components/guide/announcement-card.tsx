"use client";

import Link from "next/link";
import { Info, Navigation } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Announcement } from "@/lib/store/guide-store";
import type { Candidate } from "@/lib/engine/candidates";
import { directionPhrase, distancePhrase } from "@/lib/engine/phrase";

// The big card in the middle of the guide screen: what is being said, or
// what is coming next when the voice is quiet.
export function AnnouncementCard({ current, last, next, units }: { current: Announcement | null; last: Announcement | null; next: Candidate | null; units: "metric" | "imperial" }) {
  const shown = current ?? last;
  if (shown) {
    const c = shown.candidate;
    return (
      <div className="flex flex-col items-center gap-4 px-6 text-center" aria-live="polite">
        {c ? <Arrow relDeg={c.relDeg} /> : null}
        <p className="text-sm uppercase tracking-widest text-white/60">{current ? "Now" : "Last"}</p>
        <h2 className="text-balance text-4xl font-bold leading-tight">{shown.title}</h2>
        {c ? (
          <p className="text-xl text-white/80">
            {capitalise(directionPhrase(c.relDeg))} · {distancePhrase(c.distanceM, units)}
          </p>
        ) : null}
        <p className="max-w-md text-balance text-lg text-white/70">{shown.text.replace(/^[^:]+: /, "")}</p>
        {shown.placeId ? (
          <Link href={`/place/${encodeURIComponent(shown.placeId)}`} className={buttonVariants({ variant: "ghost", size: "lg", className: "text-white/80" })}>
            <Info aria-hidden /> Details
          </Link>
        ) : null}
      </div>
    );
  }
  if (next) {
    return (
      <div className="flex flex-col items-center gap-4 px-6 text-center">
        <Arrow relDeg={next.relDeg} dim />
        <p className="text-sm uppercase tracking-widest text-white/60">Next up</p>
        <h2 className="text-balance text-3xl font-semibold">{next.place.name}</h2>
        <p className="text-xl text-white/70">
          {capitalise(directionPhrase(next.relDeg))} · {distancePhrase(next.distanceM, units)}
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 px-6 text-center text-white/60">
      <p className="text-lg">Listening. Nothing famous nearby yet.</p>
    </div>
  );
}

function Arrow({ relDeg, dim }: { relDeg: number | null; dim?: boolean }) {
  if (relDeg === null) return null;
  return (
    <Navigation
      aria-hidden
      className={dim ? "size-16 text-white/40" : "size-20 text-amber-300"}
      style={{ transform: `rotate(${relDeg}deg)` }}
    />
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
