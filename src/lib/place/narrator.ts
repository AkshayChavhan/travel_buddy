import { create } from "zustand";
import type { Speaker } from "@/lib/voice/tts";

// One place speaks at a time, app-wide. Every Play button reads this store,
// so starting a second place flips the first button back without any wiring.

export type NarratorState = "idle" | "playing" | "paused";

type NarratorStore = {
  state: NarratorState;
  placeId: string | null;
  set: (s: Partial<Pick<NarratorStore, "state" | "placeId">>) => void;
};

export const useNarratorStore = create<NarratorStore>((set) => ({
  state: "idle",
  placeId: null,
  set: (s) => set(s),
}));

export type NarratorSpeakOptions = { lang: string; voiceURI: string | null; rate: number };

export class Narrator {
  // Speaker.speak resolves on cancel as well as on a natural end, so an
  // older narration finishing must not reset the store under a newer one.
  private seq = 0;

  constructor(
    private readonly speaker: Speaker | null,
    private readonly store = useNarratorStore,
  ) {}

  async play(placeId: string, text: string, opts: NarratorSpeakOptions) {
    const mine = ++this.seq;
    this.store.getState().set({ state: "playing", placeId });
    if (this.speaker) {
      await this.speaker.speak(text, { lang: opts.lang, voiceURI: opts.voiceURI, rate: opts.rate });
    } else {
      // No speech engine: pretend to read so the button still shows feedback.
      await new Promise((r) => setTimeout(r, Math.min(3_000, 40 * text.length)));
    }
    if (mine === this.seq) this.store.getState().set({ state: "idle", placeId: null });
  }

  pause() {
    if (this.store.getState().state !== "playing") return;
    this.speaker?.pause();
    this.store.getState().set({ state: "paused" });
  }

  resume() {
    if (this.store.getState().state !== "paused") return;
    this.speaker?.resume();
    this.store.getState().set({ state: "playing" });
  }

  stop() {
    this.seq++;
    this.speaker?.cancel();
    this.store.getState().set({ state: "idle", placeId: null });
  }

  /** Play, or pause/resume if this place is already the one speaking. */
  toggle(placeId: string, text: string, opts: NarratorSpeakOptions) {
    const { state, placeId: current } = this.store.getState();
    if (current === placeId && state === "playing") return this.pause();
    if (current === placeId && state === "paused") return this.resume();
    void this.play(placeId, text, opts);
  }
}
