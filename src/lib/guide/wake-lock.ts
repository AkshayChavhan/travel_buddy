// Keeps the screen on while a guide session runs (PLAN 5.6). Re-acquires the
// lock when the tab becomes visible again, because the browser releases it
// whenever the page is hidden.

export type WakeLockHandle = { release: () => Promise<void> };

export function acquireWakeLock(): WakeLockHandle {
  let sentinel: WakeLockSentinel | null = null;
  let released = false;
  const request = async () => {
    if (released || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    try {
      sentinel = await navigator.wakeLock.request("screen");
    } catch {
      // Low battery or unsupported: the UI shows a hint instead (5.4).
    }
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") void request();
  };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisible);
  void request();
  return {
    async release() {
      released = true;
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
      await sentinel?.release();
      sentinel = null;
    },
  };
}
