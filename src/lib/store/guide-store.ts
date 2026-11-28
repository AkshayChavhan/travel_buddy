import { create } from "zustand";

// Live state of a guide session: what the GPS says right now and what the
// voice is doing. Nothing here is persisted; trips and the "already announced"
// log live in Dexie. The state machine mirrors PLAN 5.5.1.
export type SessionState = "idle" | "listening" | "speaking" | "paused";
export type TravelMode = "stopped" | "walking" | "driving";

export type Fix = {
  lat: number;
  lng: number;
  speedMps: number | null; // metres per second, null when the device cannot tell
  headingDeg: number | null; // 0..360, null when stationary or unknown
  accuracyM: number;
  at: number; // epoch ms
};

export type Announcement = {
  placeId: string;
  text: string; // exactly what was (or will be) spoken
  kind: "announce" | "more" | "repeat" | "cluster";
  at: number;
};

type GuideState = {
  session: SessionState;
  mode: TravelMode;
  fix: Fix | null;
  tripId: number | null;
  current: Announcement | null; // being spoken right now
  last: Announcement | null; // for the Repeat button
  queue: Announcement[]; // waiting to be spoken, highest priority first

  start: (tripId: number) => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  setFix: (fix: Fix) => void;
  setMode: (mode: TravelMode) => void;
  enqueue: (a: Announcement) => void;
  beginSpeaking: (a: Announcement) => void;
  endSpeaking: () => void;
  clearQueue: () => void;
};

const initial = {
  session: "idle" as SessionState,
  mode: "stopped" as TravelMode,
  fix: null,
  tripId: null,
  current: null,
  last: null,
  queue: [],
};

export const useGuideStore = create<GuideState>((set) => ({
  ...initial,
  start: (tripId) => set({ ...initial, session: "listening", tripId }),
  stop: () => set({ ...initial }),
  pause: () => set((s) => (s.session === "idle" ? s : { session: "paused" })),
  resume: () => set((s) => (s.session === "paused" ? { session: "listening" } : s)),
  setFix: (fix) => set({ fix }),
  setMode: (mode) => set({ mode }),
  enqueue: (a) => set((s) => ({ queue: [...s.queue, a] })),
  beginSpeaking: (a) =>
    set((s) => ({
      session: s.session === "paused" ? "paused" : "speaking",
      current: a,
      queue: s.queue.filter((q) => q !== a),
    })),
  endSpeaking: () =>
    set((s) => ({
      session: s.session === "paused" ? "paused" : "listening",
      last: s.current ?? s.last,
      current: null,
    })),
  clearQueue: () => set({ queue: [] }),
}));
