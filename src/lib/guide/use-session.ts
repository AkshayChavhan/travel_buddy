"use client";

import { useCallback, useEffect, useRef } from "react";
import { db } from "@/lib/db";
import { useGuideStore } from "@/lib/store/guide-store";
import { getSpeaker } from "@/lib/voice/speaker";
import { browserGeoSource, type GeoSource } from "./geo-source";
import { GuideSession } from "./session";

// One session object for the page lifetime. The store is the UI's view of it;
// this hook exposes the commands.
let session: GuideSession | null = null;

export function useGuideSession() {
  const state = useGuideStore();
  const starting = useRef(false);

  const start = useCallback(async (geo: GeoSource = browserGeoSource()) => {
    if (starting.current || useGuideStore.getState().session !== "idle") return;
    starting.current = true;
    try {
      session = new GuideSession({ db, speaker: getSpeaker(), geo });
      await session.start();
    } catch (e) {
      useGuideStore.getState().setError(e instanceof Error ? e.message : String(e));
      useGuideStore.getState().stop();
    } finally {
      starting.current = false;
    }
  }, []);

  const stop = useCallback(async () => {
    await session?.stop();
    session = null;
  }, []);

  // Settings changed on another screen or via the quick controls: tell the engine.
  useEffect(() => {
    // Dexie hooks: subscribe with a function reference, unsubscribe with the same one.
    const onChange = () => void session?.refreshSettings();
    db.settings.hook("updating", onChange);
    db.settings.hook("creating", onChange);
    return () => {
      db.settings.hook("updating").unsubscribe(onChange);
      db.settings.hook("creating").unsubscribe(onChange);
    };
  }, []);

  return {
    ...state,
    start,
    stop,
    pause: () => session?.pause(),
    resume: () => session?.resume(),
    repeat: () => session?.repeat(),
    more: () => session?.more(),
    choose: (c: Parameters<GuideSession["choose"]>[0]) => session?.choose(c),
    dismissCluster: () => useGuideStore.getState().showCluster(null),
  };
}
