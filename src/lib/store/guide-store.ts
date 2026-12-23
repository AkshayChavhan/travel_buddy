import { create } from "zustand";
import type { Candidate } from "@/lib/engine/candidates";
import type { Cluster } from "@/lib/engine/cluster";
import type { Estimate } from "@/lib/engine/tracker";
import type { TravelMode } from "@/lib/engine/mode";

// Live state of a guide session: what the GPS says right now and what the
// voice is doing. Nothing here is persisted; trips and the "already announced"
// log live in Dexie. The state machine mirrors PLAN 5.5.1.
export type SessionState = "idle" | "starting" | "listening" | "speaking" | "paused";

export type Announcement = {
  placeId: string | null; // null for a cluster sentence
  title: string; // what to show big on the card
  text: string; // exactly what is spoken
  kind: "announce" | "more" | "repeat" | "cluster";
  candidate?: Candidate;
  lang?: string; // the language the text is actually in (English when the pack lacks the chosen one)
  at: number;
};

type GuideState = {
  session: SessionState;
  mode: TravelMode;
  estimate: Estimate | null;
  tripId: number | null;
  current: Announcement | null; // being spoken right now
  last: Announcement | null; // for Repeat / Tell me more
  cluster: Cluster | null; // picker to show, if any
  nearby: Candidate[] | null; // list to show when stopped
  candidates: Candidate[]; // what is around, for the card's "next up"
  error: string | null;

  setSession: (s: SessionState) => void;
  start: (tripId: number) => void;
  stop: () => void;
  setEstimate: (e: Estimate, mode: TravelMode) => void;
  setCandidates: (c: Candidate[]) => void;
  beginSpeaking: (a: Announcement) => void;
  endSpeaking: () => void;
  showCluster: (c: Cluster | null) => void;
  showNearby: (c: Candidate[] | null) => void;
  setError: (e: string | null) => void;
};

const initial = {
  session: "idle" as SessionState,
  mode: "stopped" as TravelMode,
  estimate: null,
  tripId: null,
  current: null,
  last: null,
  cluster: null,
  nearby: null,
  candidates: [],
  error: null,
};

export const useGuideStore = create<GuideState>((set) => ({
  ...initial,
  setSession: (session) => set({ session }),
  start: (tripId) => set({ ...initial, session: "listening", tripId }),
  stop: () => set({ ...initial }),
  setEstimate: (estimate, mode) => set({ estimate, mode }),
  setCandidates: (candidates) => set({ candidates }),
  beginSpeaking: (a) => set((s) => ({ session: s.session === "paused" ? "paused" : "speaking", current: a })),
  endSpeaking: () =>
    set((s) => ({
      session: s.session === "paused" ? "paused" : s.session === "idle" ? "idle" : "listening",
      last: s.current ?? s.last,
      current: null,
    })),
  showCluster: (cluster) => set({ cluster }),
  showNearby: (nearby) => set({ nearby }),
  setError: (error) => set({ error }),
}));
