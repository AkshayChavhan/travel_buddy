import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlaceSchema, type Place } from "@/lib/domain/place";
import { buildPolishParams, buildUserMessage, costUsd, inputHash, polishPlace, SYSTEM_PROMPT, tidy, type PolishClient, type PolishInput } from "@/server/llm/polish";
import { PolishedNarrationSchema, type PolishedNarration } from "@/server/llm/narration-schema";
import { alreadyPolished, applyNarrations, getNarrations, saveNarrations } from "@/server/llm/narrations-repo";
import { createTestDb } from "@/server/db";

const { places } = JSON.parse(readFileSync(new URL("../../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { places: unknown[] };
const karla = places.map((p) => PlaceSchema.parse(p)).find((p) => p.name === "Karla Caves")!;
const input: PolishInput = { ...karla, description: "Ancient Buddhist caves in India", sourceText: karla.en.script, osmTags: { historic: "archaeological_site", fee: "yes", opening_hours: "09:00-17:00", name: "Karla", wikipedia: "en:Karla Caves" } };

const sample: PolishedNarration = {
  en: { famousFor: "India's largest ancient chaitya hall, carved 2,000 years ago.", teaser: "Carved from the hillside around 160 BCE. The great prayer hall still has its wooden ribs.", script: "Welcome to Karla. ".repeat(20) },
  hi: { famousFor: "भारत का सबसे बड़ा प्राचीन चैत्य हॉल, दो हज़ार साल पुराना।", teaser: "पहाड़ी में तराशा गया।", script: "कार्ला में आपका स्वागत है। ".repeat(20) },
  mr: { famousFor: "भारतातील सर्वात मोठे प्राचीन चैत्यगृह, दोन हजार वर्षे जुने।", teaser: "डोंगरात कोरलेले।", script: "कार्ल्यात स्वागत आहे। ".repeat(20) },
  confidence: "high",
  notes: "",
};

describe("request building", () => {
  it("puts the frozen system prompt first with a cache marker and the place last, in a fixed field order", () => {
    const params = buildPolishParams(input);
    expect(params.model).toBe("claude-opus-5-6");
    expect(params.system).toEqual([{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }]);
    expect(params.output_config?.effort).toBe("medium");
    expect(params.output_config?.format?.type).toBe("json_schema");
    const msg = buildUserMessage(input);
    expect(msg.indexOf('"name"')).toBeLessThan(msg.indexOf('"sourceText"'));
    expect(msg).toContain('"historic": "archaeological_site"');
    expect(msg).not.toContain('"wikipedia"'); // only the tag keys worth narrating
    expect(msg).toContain("Monument of National Importance");
  });
  it("caps the source text, and hashes the facts but not the narration text", () => {
    const long = { ...input, sourceText: "x".repeat(10_000) };
    expect(buildUserMessage(long).length).toBeLessThan(4_500);
    expect(inputHash(input)).toHaveLength(16);
    expect(inputHash(long)).toBe(inputHash(input)); // text changes alone do not re-polish (it is overwritten by the polish itself)
    expect(inputHash({ ...input, facts: { ...input.facts, built: "1900" } })).not.toBe(inputHash(input));
  });
});

describe("polishPlace with a fake client", () => {
  const usage = { input_tokens: 1200, output_tokens: 900, cache_read_input_tokens: 800, cache_creation_input_tokens: 0 };
  it("returns tidy narrations and the usage on a clean finish", async () => {
    const client: PolishClient = { messages: { parse: async () => ({ stop_reason: "end_turn", parsed_output: { ...sample, en: { ...sample.en, famousFor: `  ${sample.en.famousFor}  ` } }, usage }) } };
    const out = await polishPlace(client, input);
    expect(out?.narration.en.famousFor).toBe(sample.en.famousFor);
    expect(out?.usage).toEqual(usage);
    expect(PolishedNarrationSchema.parse(out!.narration)).toBeTruthy();
  });
  it("discards anything that did not end naturally", async () => {
    for (const stop of ["max_tokens", "refusal", "schema_enforcement_failed"]) {
      const client: PolishClient = { messages: { parse: async () => ({ stop_reason: stop, parsed_output: sample, usage }) } };
      expect(await polishPlace(client, input)).toBeNull();
    }
    const empty: PolishClient = { messages: { parse: async () => ({ stop_reason: "end_turn", parsed_output: null, usage }) } };
    expect(await polishPlace(empty, input)).toBeNull();
  });
  it("tidy caps an over-long famousFor at a word boundary", () => {
    const long = tidy({ ...sample, en: { ...sample.en, famousFor: "word ".repeat(60).trim() } });
    expect(long.en.famousFor.length).toBeLessThanOrEqual(140);
    expect(long.en.famousFor.endsWith("…")).toBe(true);
  });
  it("prices a call at Opus 5.6 list prices, half in a batch", () => {
    const usd = costUsd(usage);
    expect(usd).toBeCloseTo((1200 * 4 + 800 * 0.4 + 900 * 20) / 1e6, 8);
    expect(costUsd(usage, true)).toBeCloseTo(usd / 2, 8);
  });
});

describe("narrations table", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    db = await createTestDb();
  }, 30_000);
  afterAll(() => db.$client.close());

  it("stores three rows per place, replaces on re-polish, and applies them to a place", async () => {
    await saveNarrations(db, karla.id, sample, "claude-opus-5-6", "h1");
    await saveNarrations(db, karla.id, { ...sample, en: { ...sample.en, famousFor: "Second try." } }, "claude-opus-5-6", "h2");
    const rows = (await getNarrations(db, [karla.id, "nobody"])).get(karla.id)!;
    expect(rows).toHaveLength(3);
    expect(rows.find((r) => r.lang === "en")?.famousFor).toBe("Second try.");
    expect(alreadyPolished(rows, "h2", "claude-opus-5-6")).toBe(true);
    expect(alreadyPolished(rows, "h1", "claude-opus-5-6")).toBe(false);
    expect(alreadyPolished(rows, "h2", "other-model")).toBe(false);
    expect(alreadyPolished(undefined, "h2", "claude-opus-5-6")).toBe(false);

    const applied = applyNarrations(karla, rows);
    expect(applied.en.famousFor).toBe("Second try.");
    expect(applied.translations.hi?.famousFor).toBe(sample.hi.famousFor);
    expect(applied.translations.mr?.script).toBe(sample.mr.script);
    expect(applied.id).toBe(karla.id);
    expect(applyNarrations(karla, undefined)).toBe(karla);
    const asPlace: Place = applied;
    expect(PlaceSchema.parse(asPlace)).toBeTruthy();
  });
});
