import { beforeEach, describe, expect, it } from "vitest";
import { create } from "zustand";
import { Speaker } from "@/lib/voice/tts";
import { Narrator, type NarratorState } from "@/lib/place/narrator";
import { narrationText } from "@/lib/place/narration";
import { readFileSync } from "node:fs";
import { PlaceSchema } from "@/lib/domain/place";
import { FakeSynth, FakeUtterance } from "../voice/fake-synth";

const Utter = FakeUtterance as unknown as new (text: string) => SpeechSynthesisUtterance;
const flush = () => new Promise((r) => setTimeout(r, 0));
const opts = { lang: "en-IN", voiceURI: null, rate: 1 };

function makeStore() {
  return create<{ state: NarratorState; placeId: string | null; set: (s: { state?: NarratorState; placeId?: string | null }) => void }>((set) => ({
    state: "idle",
    placeId: null,
    set: (s) => set(s),
  }));
}

describe("Narrator", () => {
  let synth: FakeSynth;
  let store: ReturnType<typeof makeStore>;
  let n: Narrator;
  beforeEach(() => {
    synth = new FakeSynth();
    store = makeStore();
    n = new Narrator(new Speaker(synth, Utter, { setTimeout, clearTimeout }), store);
  });

  it("plays one place, then goes idle when speech ends", async () => {
    void n.play("a", "Hello", opts);
    expect(store.getState()).toMatchObject({ state: "playing", placeId: "a" });
    expect(synth.current?.text).toBe("Hello");
    synth.fire.end();
    await flush();
    expect(store.getState()).toMatchObject({ state: "idle", placeId: null });
  });

  it("starting a second place cancels the first and keeps the store on the second", async () => {
    void n.play("a", "First", opts);
    void n.play("b", "Second", opts);
    await flush();
    expect(synth.cancelled).toBeGreaterThan(0);
    expect(synth.current?.text).toBe("Second");
    // The first speak() resolved on cancel; the store must still say "b".
    expect(store.getState()).toMatchObject({ state: "playing", placeId: "b" });
  });

  it("toggle pauses, resumes and stops", () => {
    n.toggle("a", "Hello", opts);
    expect(store.getState().state).toBe("playing");
    n.toggle("a", "Hello", opts);
    expect(store.getState().state).toBe("paused");
    expect(synth.paused).toBe(true);
    n.toggle("a", "Hello", opts);
    expect(store.getState().state).toBe("playing");
    n.stop();
    expect(store.getState()).toMatchObject({ state: "idle", placeId: null });
    expect(synth.current).toBeNull();
  });

  it("works without a speech engine (text-only phones)", async () => {
    const silent = new Narrator(null, store);
    void silent.play("a", "x", opts);
    expect(store.getState().state).toBe("playing");
    await new Promise((r) => setTimeout(r, 60));
    expect(store.getState().state).toBe("idle");
  });
});

describe("narrationText", () => {
  // The real pack: the hand-written demo pack has no long scripts.
  const { places } = JSON.parse(readFileSync(new URL("../../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { places: unknown[] };
  const karla = places.map((p) => PlaceSchema.parse(p)).find((p) => p.name === "Karla Caves")!;
  it("short says name, famous for and teaser; full adds the script", () => {
    const short = narrationText(karla, "en", "short");
    const full = narrationText(karla, "en", "full");
    expect(short.startsWith("Karla Caves.")).toBe(true);
    expect(short).toContain(karla.en.famousFor);
    expect(full.length).toBeGreaterThan(short.length);
    expect(full).toContain(karla.en.script);
  });
  it("uses the pack's Hindi when asked, and falls back to English for a missing language", () => {
    expect(narrationText(karla, "hi", "full")).toContain(karla.translations.hi.script);
    expect(narrationText(karla, "xx", "short")).toBe(narrationText(karla, "en", "short"));
  });
});
