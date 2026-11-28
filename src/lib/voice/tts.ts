// Thin, testable wrapper over the Web Speech API (PLAN 5.5, 5.5.1).
// Everything the guide needs: list voices, speak one utterance at a time,
// pause/resume that also works where the native pause is unreliable (iOS
// Safari), cancel, and a rate setting.

export type VoiceInfo = { voiceURI: string; name: string; lang: string; localService: boolean };

export type SpeakOptions = {
  lang?: string;
  voiceURI?: string | null;
  rate?: number; // 0.1..10 per spec; the app keeps 0.7..1.5
  onStart?: () => void;
  onEnd?: () => void; // natural end only (not cancel)
};

// The subset of the browser API used, so tests can hand in a fake.
export type SynthLike = Pick<SpeechSynthesis, "speak" | "cancel" | "pause" | "resume" | "getVoices" | "speaking" | "paused"> & {
  addEventListener?: SpeechSynthesis["addEventListener"];
};
export type UtteranceCtor = new (text: string) => SpeechSynthesisUtterance;

const RESUME_WATCHDOG_MS = 1_200;
// Engines sometimes never fire `end` (headless browsers, some Android voices
// after a pause). An utterance is considered finished after the time it would
// plausibly take to say it, plus a margin, so the guide never stalls.
const MS_PER_CHAR = 90;
const END_WATCHDOG_MARGIN_MS = 4_000;

export class Speaker {
  private current: { utter: SpeechSynthesisUtterance; text: string; opts: SpeakOptions; charIndex: number; resolve: () => void } | null = null;
  private pausedByUs = false;
  private watchdog: ReturnType<typeof setTimeout> | null = null;
  private endWatchdog: ReturnType<typeof setTimeout> | null = null;
  private resumedEvidence = false;

  constructor(
    private readonly synth: SynthLike,
    private readonly Utterance: UtteranceCtor,
    private readonly timers: { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout } = globalThis,
  ) {}

  static fromWindow(): Speaker | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    return new Speaker(window.speechSynthesis, window.SpeechSynthesisUtterance);
  }

  listVoices(lang?: string): VoiceInfo[] {
    const all = this.synth.getVoices().map((v) => ({ voiceURI: v.voiceURI, name: v.name, lang: v.lang, localService: v.localService }));
    if (!lang) return all;
    const base = lang.toLowerCase().split("-")[0];
    return all.filter((v) => v.lang.toLowerCase().split("-")[0] === base);
  }

  get speaking() {
    return this.current !== null;
  }
  get paused() {
    return this.pausedByUs;
  }

  /** Resolves when the utterance finishes or is cancelled. Cancels anything in progress first. */
  speak(text: string, opts: SpeakOptions = {}): Promise<void> {
    this.cancel();
    return new Promise<void>((resolve) => {
      this.start(text, opts, 0, resolve, true);
    });
  }

  /** On iOS the first utterance must start inside a user gesture; call this from the Start button. */
  warmUp() {
    const u = new this.Utterance("");
    u.volume = 0;
    this.synth.speak(u);
  }

  pause() {
    if (!this.current || this.pausedByUs) return;
    this.pausedByUs = true;
    this.synth.pause();
  }

  resume() {
    if (!this.current || !this.pausedByUs) return;
    this.pausedByUs = false;
    this.resumedEvidence = false;
    this.synth.resume();
    // Native resume is unreliable on iOS Safari: if no boundary/end arrives
    // soon, re-speak the remainder from the last word boundary instead.
    this.clearWatchdog();
    this.watchdog = this.timers.setTimeout(() => {
      if (this.current && !this.resumedEvidence && !this.pausedByUs) this.respeakRemainder();
    }, RESUME_WATCHDOG_MS);
  }

  cancel() {
    this.clearWatchdog();
    this.clearEndWatchdog();
    const cur = this.current;
    this.current = null;
    this.pausedByUs = false;
    if (cur) {
      this.synth.cancel();
      cur.resolve();
    }
  }

  private respeakRemainder() {
    const cur = this.current;
    if (!cur) return;
    // A word boundary marks the start of the word being spoken, so resuming
    // from it repeats that one word rather than cutting it in half.
    const remainder = cur.text.slice(cur.charIndex);
    this.synth.cancel();
    this.current = null;
    this.start(remainder.trim() || cur.text, cur.opts, 0, cur.resolve, false);
  }

  private start(text: string, opts: SpeakOptions, charOffset: number, resolve: () => void, fireStart: boolean) {
    const utter = new this.Utterance(text);
    if (opts.lang) utter.lang = opts.lang;
    if (opts.rate) utter.rate = opts.rate;
    if (opts.voiceURI) {
      const v = this.synth.getVoices().find((x) => x.voiceURI === opts.voiceURI);
      if (v) utter.voice = v;
    }
    const entry = { utter, text, opts, charIndex: charOffset, resolve };
    this.current = entry;
    const finish = () => {
      if (this.current !== entry) return; // cancelled or replaced
      this.clearWatchdog();
      this.clearEndWatchdog();
      this.current = null;
      this.pausedByUs = false;
      opts.onEnd?.();
      resolve();
    };
    this.armEndWatchdog(entry, finish);
    utter.onstart = () => {
      if (fireStart) opts.onStart?.();
    };
    utter.onboundary = (e) => {
      if (this.current !== entry) return;
      this.resumedEvidence = true;
      if (e.name === "word" && typeof e.charIndex === "number") entry.charIndex = e.charIndex;
    };
    utter.onresume = () => {
      this.resumedEvidence = true;
    };
    utter.onend = finish;
    utter.onerror = (e) => {
      if (this.current !== entry) return;
      if (e.error === "interrupted" || e.error === "canceled") return; // our own cancel
      this.clearWatchdog();
      this.clearEndWatchdog();
      this.current = null;
      this.pausedByUs = false;
      resolve();
    };
    this.synth.speak(utter);
  }

  private clearWatchdog() {
    if (this.watchdog) this.timers.clearTimeout(this.watchdog);
    this.watchdog = null;
  }

  private armEndWatchdog(entry: NonNullable<typeof this.current>, finish: () => void) {
    this.clearEndWatchdog();
    const rate = entry.opts.rate ?? 1;
    const budget = (entry.text.length * MS_PER_CHAR) / rate + END_WATCHDOG_MARGIN_MS;
    this.endWatchdog = this.timers.setTimeout(() => {
      if (this.current === entry && !this.pausedByUs) finish();
      else if (this.current === entry) this.armEndWatchdog(entry, finish); // paused: try again later
    }, budget);
  }

  private clearEndWatchdog() {
    if (this.endWatchdog) this.timers.clearTimeout(this.endWatchdog);
    this.endWatchdog = null;
  }
}
