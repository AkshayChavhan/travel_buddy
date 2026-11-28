// Build a pack from the command line, against the local PGlite database.
//   npx tsx scripts/build-pack.ts region "Lonavala" 73.3 18.6 73.65 18.85 en,hi
//   npx tsx scripts/build-pack.ts corridor 73.8567 18.5204 73.385 18.755 15 en
//   npx tsx scripts/build-pack.ts city "Pune" 73.8567 18.5204 8 en
// Add --force to rebuild instead of reusing a stored pack.
// Writes the places to data/packs/<id>.json as well, for inspection.
import { mkdirSync, writeFileSync } from "node:fs";
import { getDb } from "@/server/db";
import { buildPack, type PackRequest } from "@/server/pipeline/build-pack";

const force = process.argv.includes("--force");
const [kind, ...rest] = process.argv.slice(2).filter((a) => a !== "--force");
const langs = (s?: string) => (s ? s.split(",") : ["en"]);
let req: PackRequest;
if (kind === "region") {
  const [name, w, s, e, n, l] = rest;
  req = { type: "region", name, bbox: [Number(w), Number(s), Number(e), Number(n)], languages: langs(l) };
} else if (kind === "corridor") {
  const [fx, fy, tx, ty, buf, l] = rest;
  req = { type: "corridor", from: [Number(fx), Number(fy)], to: [Number(tx), Number(ty)], bufferKm: buf ? Number(buf) : undefined, languages: langs(l) };
} else if (kind === "city") {
  const [name, cx, cy, r, l] = rest;
  req = { type: "city", name, center: [Number(cx), Number(cy)], radiusKm: r ? Number(r) : undefined, languages: langs(l) };
} else {
  console.error("usage: build-pack.ts region|corridor|city ...");
  process.exit(1);
}

const t0 = Date.now();
const db = await getDb();
const { manifest, places, reused } = await buildPack(req, {
  db,
  force,
  onProgress: (stage, detail) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${stage}${detail ? ` ${detail}` : ""}`),
});
mkdirSync("data/packs", { recursive: true });
writeFileSync(`data/packs/${manifest.id.replace(":", "_")}.json`, JSON.stringify({ manifest, places }, null, 1));
console.log(reused ? "reused" : "built", manifest.id, `${manifest.placeCount} places`, `${(manifest.sizeBytes / 1024).toFixed(0)} kB`, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log("top 15:");
for (const p of places.slice(0, 15)) console.log(` ${String(p.score).padStart(3)} ${p.category.padEnd(9)} ${p.name} — ${p.en.famousFor}`);
process.exit(0);
