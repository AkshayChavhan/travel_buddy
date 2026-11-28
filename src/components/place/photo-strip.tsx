"use client";

import { Landmark } from "lucide-react";

// Swipeable hero photos with CSS scroll-snap. Plain <img> on purpose: the
// service worker caches Wikimedia photos by their exact URL (topic 07), and
// next/image would rewrite them to /_next/image?url=…, a URL the offline
// cache has never seen.
export function PhotoStrip({ urls, alt }: { urls: string[]; alt: string }) {
  if (urls.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5 text-primary/60" aria-hidden>
        <Landmark className="size-16" />
      </div>
    );
  }
  return (
    <div className="flex h-56 snap-x snap-mandatory overflow-x-auto bg-muted" role="list" aria-label="Photos">
      {urls.map((u, i) => (
        <div key={u} className="relative h-full w-full shrink-0 snap-center" role="listitem">
          {/* eslint-disable-next-line @next/next/no-img-element -- exact URLs keep the offline cache working */}
          <img src={u} alt={i === 0 ? alt : `${alt}, photo ${i + 1}`} className="h-full w-full object-cover" loading={i === 0 ? "eager" : "lazy"} />
        </div>
      ))}
    </div>
  );
}
