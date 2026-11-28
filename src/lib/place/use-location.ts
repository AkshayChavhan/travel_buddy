"use client";

import { useEffect, useRef, useState } from "react";
import { distanceM, type LatLng } from "@/lib/engine/geo";

// Where the phone is, for screens outside a guide session. Explicit states
// so the UI can explain itself instead of showing an empty list.

export type LocationStatus = "locating" | "ready" | "denied" | "unavailable" | "manual";

export type LocationState = {
  status: LocationStatus;
  pos: LatLng | null;
  accuracyM: number | null;
  label: string | null; // for a manual anchor: what it is ("Karla Caves")
};

// GPS jitters by a few metres every second; re-querying the database for
// that would make the list flicker. Only a real move changes the position.
const MOVE_THRESHOLD_M = 25;

/**
 * GPS when `manual` is null; otherwise the given anchor, with no watch
 * running. The caller owns `manual` (the Nearby screen keeps it in a store).
 */
export function useLocation(manual: { pos: LatLng; label: string } | null = null): LocationState {
  const [gps, setState] = useState<LocationState>({ status: "locating", pos: null, accuracyM: null, label: null });
  const last = useRef<LatLng | null>(null);
  const wantGps = manual === null;

  useEffect(() => {
    if (!wantGps) return;
    last.current = null;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      // Deferred a tick: React's lint forbids a synchronous setState in an
      // effect, and the browser's own callbacks below are asynchronous anyway.
      const t = setTimeout(() => setState({ status: "unavailable", pos: null, accuracyM: null, label: null }), 0);
      return () => clearTimeout(t);
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
        if (last.current && distanceM(last.current, pos) < MOVE_THRESHOLD_M) {
          setState((s) => ({ ...s, accuracyM: p.coords.accuracy }));
          return;
        }
        last.current = pos;
        setState({ status: "ready", pos, accuracyM: p.coords.accuracy, label: null });
      },
      (e) => {
        last.current = null;
        setState({ status: e.code === e.PERMISSION_DENIED ? "denied" : "unavailable", pos: null, accuracyM: null, label: null });
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [wantGps]);

  if (manual) return { status: "manual", pos: manual.pos, accuracyM: null, label: manual.label };
  return gps;
}
