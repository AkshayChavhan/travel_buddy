import { eq } from "drizzle-orm";
import type { Db } from "@/server/db";
import { packs, polishJobs } from "@/server/db/schema";
import { finishPack, getChunk, getPack } from "@/server/db/packs-repo";
import type { Place } from "@/lib/domain/place";
import { NARRATION_LANGUAGES, PolishedNarrationSchema } from "./narration-schema";
import { alreadyPolished, applyNarrations, getNarrations, saveNarrations } from "./narrations-repo";
import { buildPolishParams, costUsd, inputHash, POLISH_MODEL, tidy, type PolishInput } from "./polish";

// A pack's worth of places through the Message Batches API: submit, wait,
// apply, rebuild the pack. Every step is a function so the CLI can run one at
// a time and the tests can run them against a fake client.

// The slice of the SDK the job needs; tests hand in a fake.
export type BatchRequest = { custom_id: string; params: ReturnType<typeof buildPolishParams> };
export type BatchStatus = { id: string; processing_status: string; request_counts: { processing: number; succeeded: number; errored: number; canceled: number; expired: number } };
export type BatchResult = {
  custom_id: string;
  result:
    | { type: "succeeded"; message: { stop_reason: string | null; content: Array<{ type: string; text?: string }>; usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } } }
    | { type: "errored"; error: unknown }
    | { type: "canceled" }
    | { type: "expired" };
};
export type BatchClient = {
  messages: {
    batches: {
      create: (p: { requests: BatchRequest[] }) => Promise<BatchStatus>;
      retrieve: (id: string) => Promise<BatchStatus>;
      results: (id: string) => Promise<AsyncIterable<BatchResult>>;
    };
  };
};

/** Every place of a pack, from its chunks. */
export async function loadPackPlaces(db: Db, packId: string): Promise<Place[]> {
  const pack = await getPack(db, packId);
  if (!pack) throw new Error(`No pack ${packId}`);
  const out: Place[] = [];
  for (let n = 0; n < pack.chunkCount; n++) out.push(...((await getChunk(db, packId, n)) ?? []));
  return out;
}

/** What the model should see for a place: the article text the template already extracted. */
export function toPolishInput(p: Place): PolishInput {
  const source = [p.en.teaser, p.en.script].filter((t, i, a) => t && a.indexOf(t) === i).join("\n");
  return { id: p.id, name: p.name, localName: p.localName, category: p.category, facts: p.facts, practical: p.practical, en: p.en, sourceText: source };
}

/** Places with an article whose stored narration is missing or stale. */
export async function placesToPolish(db: Db, places: Place[], model = POLISH_MODEL, force = false): Promise<Array<{ place: Place; input: PolishInput; hash: string }>> {
  const withArticle = places.filter((p) => p.sources.wikipedia && p.en.script.length > 80);
  const stored = await getNarrations(db, withArticle.map((p) => p.id));
  const out: Array<{ place: Place; input: PolishInput; hash: string }> = [];
  for (const place of withArticle) {
    const input = toPolishInput(place);
    const hash = inputHash(input);
    if (force || !alreadyPolished(stored.get(place.id), hash, model)) out.push({ place, input, hash });
  }
  return out;
}

/** Submit one batch for the pack; returns the job row (or null when nothing needs polishing). */
export async function submitPolishBatch(db: Db, client: BatchClient, packId: string, opts: { limit?: number; model?: string; force?: boolean } = {}) {
  const model = opts.model ?? POLISH_MODEL;
  const todo = (await placesToPolish(db, await loadPackPlaces(db, packId), model, opts.force)).slice(0, opts.limit ?? Infinity);
  if (todo.length === 0) return null;
  const requests: BatchRequest[] = todo.map((t, i) => ({ custom_id: `p${i}`, params: { ...buildPolishParams(t.input), model } }));
  const batch = await client.messages.batches.create({ requests });
  const row = { id: batch.id, packId, model, status: "submitted", requests: todo.map((t, i) => ({ customId: `p${i}`, placeId: t.place.id, inputHash: t.hash })) };
  await db.insert(polishJobs).values(row);
  return { ...row, count: todo.length };
}

export async function batchStatus(client: BatchClient, jobId: string): Promise<BatchStatus> {
  return client.messages.batches.retrieve(jobId);
}

/** Store every successful result, count the rest, rebuild the pack. */
export async function applyPolishBatch(db: Db, client: BatchClient, jobId: string): Promise<{ succeeded: number; failed: number; costUsd: number; manifestVersion: string | null }> {
  const job = (await db.select().from(polishJobs).where(eq(polishJobs.id, jobId)))[0];
  if (!job) throw new Error(`No polish job ${jobId}`);
  const byCustomId = new Map(job.requests.map((r) => [r.customId, r]));
  let succeeded = 0;
  let failed = 0;
  let cost = 0;
  for await (const r of await client.messages.batches.results(jobId)) {
    const req = byCustomId.get(r.custom_id);
    if (!req) continue;
    if (r.result.type !== "succeeded" || r.result.message.stop_reason !== "end_turn") {
      failed++;
      continue;
    }
    const text = r.result.message.content.find((b) => b.type === "text")?.text ?? "";
    const parsed = PolishedNarrationSchema.safeParse(safeJson(text));
    if (!parsed.success) {
      failed++;
      continue;
    }
    await saveNarrations(db, req.placeId, tidy(parsed.data), job.model, req.inputHash);
    cost += costUsd(r.result.message.usage, true);
    succeeded++;
  }
  const manifestVersion = succeeded > 0 ? await rebuildWithNarrations(db, job.packId) : null;
  await db.update(polishJobs).set({ status: "applied", succeeded, failed, costUsd: cost.toFixed(4), appliedAt: new Date() }).where(eq(polishJobs.id, jobId));
  return { succeeded, failed, costUsd: cost, manifestVersion };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Rewrite the pack's chunks with every stored narration; add the languages; bump the version. */
export async function rebuildWithNarrations(db: Db, packId: string): Promise<string> {
  const places = await loadPackPlaces(db, packId);
  const rows = await getNarrations(db, places.map((p) => p.id));
  const polished = places.map((p) => applyNarrations(p, rows.get(p.id)));
  const pack = (await getPack(db, packId))!;
  const languages = [...new Set([...pack.languages, ...NARRATION_LANGUAGES])];
  const version = `${pack.version.split("+")[0]}+p${Date.now().toString(36)}`; // "+p…": polished edition of the same build
  await db.update(packs).set({ languages, version }).where(eq(packs.id, packId));
  await finishPack(db, packId, polished);
  return version;
}
