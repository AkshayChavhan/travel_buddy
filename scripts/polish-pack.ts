// Polish a pack's narration with Claude through the Message Batches API.
//   npm run pack:polish -- <packId>                 submit, wait, apply (default)
//   npm run pack:polish -- <packId> --submit        submit only, print the job id
//   npm run pack:polish -- <packId> --apply <jobId> apply a finished batch
//   npm run pack:polish -- <packId> --direct --limit 3   a few places now, full price, printed
//   add --force to polish places that already have a current narration
// Needs ANTHROPIC_API_KEY (or an `ant auth login` profile); see docs/PENDING.md.
import Anthropic from "@anthropic-ai/sdk";
import { getDb } from "@/server/db";
import { applyPolishBatch, batchStatus, loadPackPlaces, placesToPolish, submitPolishBatch } from "@/server/llm/batch";
import { saveNarrations } from "@/server/llm/narrations-repo";
import { costUsd, polishPlace } from "@/server/llm/polish";

const args = process.argv.slice(2);
const packId = args.find((a) => !a.startsWith("--") && !/^msgbatch_/.test(a));
const flag = (f: string) => args.includes(f);
const after = (f: string) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
if (!packId) {
  console.error("usage: polish-pack.ts <packId> [--submit | --apply <jobId> | --direct --limit N]");
  process.exit(1);
}
if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN && !process.env.ANTHROPIC_PROFILE) {
  console.error("No Claude credentials. Set ANTHROPIC_API_KEY in .env (docs/PENDING.md), or sign in with `ant auth login`. Packs keep their template narration until then.");
  process.exit(2);
}

const client = new Anthropic();
const db = await getDb();

if (flag("--direct")) {
  const limit = Number(after("--limit") ?? 3);
  const todo = (await placesToPolish(db, await loadPackPlaces(db, packId), undefined, flag("--force"))).slice(0, limit);
  let total = 0;
  for (const t of todo) {
    const out = await polishPlace(client, t.input);
    if (!out) {
      console.log(`✗ ${t.place.name}: no clean result`);
      continue;
    }
    await saveNarrations(db, t.place.id, out.narration, "claude-opus-5-6", out.inputHash);
    total += costUsd(out.usage);
    console.log(`\n== ${t.place.name} (${out.narration.confidence}, $${costUsd(out.usage).toFixed(4)})`);
    for (const lang of ["en", "hi", "mr"] as const) console.log(`[${lang}] ${out.narration[lang].famousFor}\n     ${out.narration[lang].teaser}`);
    if (out.narration.notes) console.log(`notes: ${out.narration.notes}`);
  }
  console.log(`\n${todo.length} places, $${total.toFixed(4)}. Run without --direct to polish the whole pack in a batch and rebuild it.`);
  process.exit(0);
}

let jobId = after("--apply");
if (!jobId) {
  const job = await submitPolishBatch(db, client, packId, { force: flag("--force") });
  if (!job) {
    console.log("Nothing to polish: every place with an article already has a current narration.");
    process.exit(0);
  }
  jobId = job.id;
  console.log(`Submitted ${job.count} places as batch ${jobId}`);
  if (flag("--submit")) process.exit(0);
  for (;;) {
    const s = await batchStatus(client, jobId);
    console.log(`  ${s.processing_status}: ${s.request_counts.succeeded} done, ${s.request_counts.processing} processing, ${s.request_counts.errored} errored`);
    if (s.processing_status === "ended") break;
    await new Promise((r) => setTimeout(r, 30_000));
  }
}
const r = await applyPolishBatch(db, client, jobId);
console.log(`Applied: ${r.succeeded} polished, ${r.failed} failed, $${r.costUsd.toFixed(4)}${r.manifestVersion ? `, pack now version ${r.manifestVersion}` : ""}`);
