import type { RawFix } from "@/lib/engine/tracker";

// Where fixes come from. The browser's watchPosition in real use; a replayed
// list of fixes for tests and the desktop demo. Both have the same shape so
// the session controller cannot tell them apart.

export type GeoSource = {
  start: (onFix: (fix: RawFix) => void, onError: (message: string) => void) => () => void; // returns stop()
};

export function browserGeoSource(): GeoSource {
  return {
    start(onFix, onError) {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        onError("This device has no location service.");
        return () => {};
      }
      const id = navigator.geolocation.watchPosition(
        (p) =>
          onFix({
            lat: p.coords.latitude,
            lng: p.coords.longitude,
            accuracyM: p.coords.accuracy,
            speedMps: p.coords.speed,
            headingDeg: p.coords.heading !== null && !Number.isNaN(p.coords.heading) ? p.coords.heading : null,
            at: p.timestamp,
          }),
        (e) => onError(e.code === e.PERMISSION_DENIED ? "Location permission was denied." : e.message),
        { enableHighAccuracy: true, maximumAge: 1_000, timeout: 15_000 },
      );
      return () => navigator.geolocation.clearWatch(id);
    },
  };
}

/**
 * Emits pre-computed fixes on a timer, `speedup` times faster than real time.
 * The fixes keep their own timestamps: the engine's clock is route time, so
 * cooldowns and mode hold times still mean seconds of driving, not seconds
 * of demo. (Re-stamping to wall time made a 20 s cooldown span 4 km at 10×.)
 */
export function replayGeoSource(fixes: RawFix[], speedup = 1): GeoSource {
  return {
    start(onFix) {
      let i = 0;
      let timer: ReturnType<typeof setTimeout> | null = null;
      const tickNext = () => {
        if (i >= fixes.length) return;
        const f = fixes[i++];
        onFix(f);
        if (i < fixes.length) timer = setTimeout(tickNext, (fixes[i].at - f.at) / speedup);
      };
      tickNext();
      return () => {
        if (timer) clearTimeout(timer);
        i = fixes.length;
      };
    },
  };
}

/** A source the test drives by hand. */
export function manualGeoSource() {
  let handler: ((fix: RawFix) => void) | null = null;
  const source: GeoSource = {
    start(onFix) {
      handler = onFix;
      return () => {
        handler = null;
      };
    },
  };
  return { source, emit: (fix: RawFix) => handler?.(fix), get active() { return handler !== null; } };
}
