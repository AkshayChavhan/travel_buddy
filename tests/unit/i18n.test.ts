import { describe, expect, it } from "vitest";
import { fallbackNotice, pickNarration } from "@/lib/i18n/languages";
import { DEFAULT_SETTINGS, voiceFor } from "@/lib/domain/settings";
import { samplePlaces } from "@/lib/demo/sample-pack";

describe("pickNarration", () => {
  const place = { en: samplePlaces[0].en, translations: { hi: { famousFor: "हिंदी", teaser: "", script: "" } } };
  it("returns the chosen language when the pack has it, English with a flag when it does not", () => {
    expect(pickNarration(place, "hi")).toMatchObject({ lang: "hi", fellBack: false });
    expect(pickNarration(place, "mr")).toMatchObject({ lang: "en", fellBack: true, narration: place.en });
    expect(pickNarration(place, "en")).toMatchObject({ lang: "en", fellBack: false });
  });
  it("names the missing language in the notice", () => {
    expect(fallbackNotice("mr")).toBe("This place has no Marathi narration yet, so here it is in English.");
  });
});

describe("voiceFor", () => {
  it("reads the per-language voice, null when none was chosen", () => {
    const s = { ...DEFAULT_SETTINGS, voiceByLang: { hi: "Lekha", en: null } };
    expect(voiceFor(s, "hi")).toBe("Lekha");
    expect(voiceFor(s, "en")).toBeNull();
    expect(voiceFor(s, "mr")).toBeNull();
  });
});
