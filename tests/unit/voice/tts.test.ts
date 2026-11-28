import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Speaker } from "@/lib/voice/tts";
import { FakeSynth, FakeUtterance, voice } from "./fake-synth";

const Utter = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance;

describe("Speaker", () => {
  let synth: FakeSynth;
  let speaker: Speaker;
  beforeEach(() => {
    vi.useFakeTimers();
    synth = new FakeSynth();
    synth.voices = [voice("en-IN-1", "Rishi", "en-IN"), voice("hi-IN-1", "Lekha", "hi-IN"), voice("en-US-1", "Samantha", "en-US")];
    speaker = new Speaker(synth, Utter, { setTimeout, clearTimeout });
  });
  afterEach(() => vi.useRealTimers());

  it("lists voices, optionally filtered by language family", () => {
    expect(speaker.listVoices()).toHaveLength(3);
    expect(speaker.listVoices("en").map((v) => v.name)).toEqual(["Rishi", "Samantha"]);
    expect(speaker.listVoices("hi-IN").map((v) => v.name)).toEqual(["Lekha"]);
  });

  it("speaks with lang, rate and the chosen voice, and resolves on end", async () => {
    const onEnd = vi.fn();
    const p = speaker.speak("On your left, 5 kilometres: Karla Caves.", { lang: "en-IN", rate: 1.2, voiceURI: "en-IN-1", onEnd });
    expect(speaker.speaking).toBe(true);
    const u = synth.spoken[0];
    expect(u.lang).toBe("en-IN");
    expect(u.rate).toBe(1.2);
    expect(u.voice?.name).toBe("Rishi");
    synth.fire.end();
    await p;
    expect(speaker.speaking).toBe(false);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("a new speak cancels the previous one, which resolves without onEnd", async () => {
    const onEnd = vi.fn();
    const first = speaker.speak("first", { onEnd });
    speaker.speak("second");
    await first;
    expect(onEnd).not.toHaveBeenCalled();
    expect(synth.cancelled).toBe(1);
    expect(synth.current?.text).toBe("second");
  });

  it("pause and resume use the native engine when it works", () => {
    speaker.speak("one two three four");
    speaker.pause();
    expect(synth.paused).toBe(true);
    expect(speaker.paused).toBe(true);
    speaker.resume();
    expect(synth.paused).toBe(false);
    vi.advanceTimersByTime(2_000);
    expect(synth.spoken).toHaveLength(1); // no re-speak needed
  });

  it("falls back to re-speaking the remainder when resume does nothing (iOS)", () => {
    synth.brokenPause = true;
    speaker.speak("On your left: Karla Caves. Carved around 100 BCE.");
    synth.fire.boundary(0);
    synth.fire.boundary(14); // "Karla" starts at index 14
    speaker.pause();
    speaker.resume();
    vi.advanceTimersByTime(1_300);
    expect(synth.spoken).toHaveLength(2);
    expect(synth.spoken[1].text).toBe("Karla Caves. Carved around 100 BCE.");
    expect(speaker.speaking).toBe(true);
  });

  it("cancel stops everything and resolves the promise", async () => {
    const p = speaker.speak("hello");
    speaker.pause();
    speaker.cancel();
    await p;
    expect(speaker.speaking).toBe(false);
    expect(speaker.paused).toBe(false);
    expect(synth.cancelled).toBe(1);
  });

  it("finishes on its own when the engine never fires end", async () => {
    const onEnd = vi.fn();
    const p = speaker.speak("twenty characters!!", { onEnd, rate: 1 }); // 19 chars → 1.7 s + 4 s margin
    vi.advanceTimersByTime(5_000);
    expect(speaker.speaking).toBe(true);
    vi.advanceTimersByTime(1_000);
    await p;
    expect(speaker.speaking).toBe(false);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it("the end watchdog waits while paused", () => {
    speaker.speak("twenty characters!!");
    speaker.pause();
    vi.advanceTimersByTime(10_000);
    expect(speaker.speaking).toBe(true);
  });

  it("warmUp speaks a silent empty utterance", () => {
    speaker.warmUp();
    expect(synth.spoken[0].text).toBe("");
    expect(synth.spoken[0].volume).toBe(0);
  });
});
