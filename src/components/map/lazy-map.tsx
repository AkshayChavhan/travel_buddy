"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// MapLibre is large and needs window; load it only when a map is on screen.
export const LazyMap = dynamic(() => import("./map-view").then((m) => m.MapView), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" aria-label="Loading map" />,
});
