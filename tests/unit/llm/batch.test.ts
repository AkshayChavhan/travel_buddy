import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PlaceSchema, type Place } from "@/lib/domain/place";
import { createTestDb } from "@/server/db";
import { finishPack, getPack, startPack } from "@/server/db/packs-repo";
import { applyPolishBatch, loadPackPlaces, placesToPolish, submitPolishBatch, toPolishInput, type BatchClient, type BatchRequest, type BatchResult } from "@/server/llm/batch";
import type { PolishedNarration } from "@/server/llm/narration-schema";

const { places: raw } = JSON.parse(readFileSync(new URL("../../fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { places: unknown[] };
const all = raw.map((p) => PlaceSchema.parse(p));
const withArticle = all.filter((p) => p.sources.wikipedia).slice(0, 3);
const without = all.find((p) => !p.sources.wikipedia)!;
const packPlaces: Place[] = [...withArticle, without];

const narrationFor = (p: Place): PolishedNarration => ({
  en: { famousFor: `Polished ${p.name}.`, teaser: "Two sentences. Here.", script: "A long script. ".repeat(12) },
  hi: { famousFor: `पॉलिश ${p.name}।`, teaser: "दो वाक्य।", script: "लंबी कथा। ".repeat(12) },
  mr: { famousFor: `पॉलिश ${p.name}।`, teaser: "दोन वाक्ये।", script: "लांब कथा। ".repeat(12) },
  confidence: "high",
  notes: "",
});

function fakeBatches() {
  let submitted: BatchRequest[] = [];
  const client: BatchClient = {
    messages: {
      batches: {
        create: async ({ requests }) => { submitted = requests; return { id: "msgbatch_test1", processing_status: "in_progress", request_counts: { processing: requests.length, succeeded: 0, errored: 0, canceled: 0, expired: 0 } }; },
        retrieve: async (id) => ({ id, processing_status: "ended", request_counts: { processing: 0, succeeded: submitted.length - 1, errored: 1, canceled: 0, expired: 0 } }),
        results: async () => (async function* () {
          for (const [i, r] of submitted.entries()) {
            const name = JSON.parse(String(r.params.messages[0].content).replace(/^Place:\n/, "")).name as string;
            const place = withArticle.find((p) => p.name === name)!;
            if (i === submitted.length - 1) { yield { custom_id: r.custom_id, result: { type: "errored", error: { type: "api_error" } } } as BatchResult; continue; }
            yield { custom_id: r.custom_id, result: { type: "succeeded", message: { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(narrationFor(place)) }], usage: { input_tokens: 1500, output_tokens: 1000, cache_read_input_tokens: 900 } } } } as BatchResult;
          }
        })(),
      },
    },
  };
  return { client, get submitted() { return submitted; } };
}

describe("polish batch job on an in-memory pack", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>;
  const packId = "corridor:polishtest";
  beforeAll(async () => {
    db = await createTestDb();
    await startPack(db, { id: packId, requestKey: "k", type: "corridor", name: "Test", bbox: [73, 18, 74, 19], languages: ["en"], version: "v1" });
    await finishPack(db, packId, packPlaces);
  }, 30_000);
  afterAll(() => db.$client.close());

  it("selects only places with an article and enough text", async () => {
    const todo = await placesToPolish(db, await loadPackPlaces(db, packId));
    expect(todo.map((t) => t.place.id).sort()).toEqual(withArticle.map((p) => p.id).sort());
    const input = toPolishInput(withArticle[0]);
    expect(input.sourceText).toContain(withArticle[0].en.script.slice(0, 40));
  });

  it("submits one request per place, applies the results, skips the failed one, and rebuilds the pack", async () => {
    const fake = fakeBatches();
    const job = await submitPolishBatch(db, fake.client, packId);
    expect(job?.count).toBe(3);
    expect(fake.submitted.map((r) => r.custom_id)).toEqual(["p0", "p1", "p2"]);
    expect(fake.submitted[0].params.model).toBe("claude-opus-5-6");
    expect(fake.submitted[0].params.output_config?.format?.type).toBe("json_schema");

    const r = await applyPolishBatch(db, fake.client, job!.id);
    expect(r).toMatchObject({ succeeded: 2, failed: 1 });
    expect(r.costUsd).toBeCloseTo(2 * ((1500 * 4 + 900 * 0.4 + 1000 * 20) / 1e6) / 2, 6);
    expect(r.manifestVersion).toMatch(/^v1\+p/);

    const pack = (await getPack(db, packId))!;
    expect(pack.languages.sort()).toEqual(["en", "hi", "mr"]);
    const rebuilt = await loadPackPlaces(db, packId);
    const first = rebuilt.find((p) => p.id === withArticle[0].id)!;
    expect(first.en.famousFor).toBe(`Polished ${first.name}.`);
    expect(first.translations.mr?.famousFor).toBe(`पॉलिश ${first.name}।`);
    const failedOne = rebuilt.find((p) => p.id === withArticle[2].id)!;
    expect(failedOne.en.famousFor).toBe(withArticle[2].en.famousFor); // template kept
    expect(rebuilt.find((p) => p.id === without.id)!.en).toEqual(without.en);

    // The failed place is still due; the two polished ones are not.
    const again = await placesToPolish(db, await loadPackPlaces(db, packId));
    expect(again.map((t) => t.place.id)).toEqual([withArticle[2].id]);
    expect(await submitPolishBatch(db, fake.client, packId, { limit: 0 })).toBeNull();
  });
});
