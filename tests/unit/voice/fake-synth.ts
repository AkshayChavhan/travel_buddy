import type { SynthLike } from "@/lib/voice/tts";

// A controllable stand-in for window.speechSynthesis. Tests drive it by hand:
// `fire.boundary(i)`, `fire.end()`. `brokenPause` mimics iOS Safari, where
// pause() stops audio but resume() never continues.

export class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: ((e: unknown) => void) | null = null;
  onend: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onboundary: ((e: { name: string; charIndex: number }) => void) | null = null;
  onresume: ((e: unknown) => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

export class FakeSynth implements SynthLike {
  spoken: FakeUtterance[] = [];
  current: FakeUtterance | null = null;
  speaking = false;
  paused = false;
  brokenPause = false;
  cancelled = 0;
  voices: SpeechSynthesisVoice[] = [];

  speak(u: SpeechSynthesisUtterance) {
    const f = u as unknown as FakeUtterance;
    this.spoken.push(f);
    this.current = f;
    this.speaking = true;
    this.paused = false;
    f.onstart?.({});
  }
  cancel() {
    this.cancelled++;
    const cur = this.current;
    this.current = null;
    this.speaking = false;
    this.paused = false;
    cur?.onerror?.({ error: "interrupted" });
  }
  pause() {
    this.paused = true;
  }
  resume() {
    if (this.brokenPause) return; // iOS: nothing happens
    this.paused = false;
    this.current?.onresume?.({});
  }
  getVoices() {
    return this.voices;
  }

  fire = {
    boundary: (charIndex: number) => this.current?.onboundary?.({ name: "word", charIndex }),
    end: () => {
      const cur = this.current;
      this.current = null;
      this.speaking = false;
      cur?.onend?.({});
    },
  };
}

export const voice = (voiceURI: string, name: string, lang: string, localService = true) =>
  ({ voiceURI, name, lang, localService, default: false }) as SpeechSynthesisVoice;
