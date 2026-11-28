// Puts the recorded Pune–Khandala pack into the local database so the
// Download screen's Popular tab and the end-to-end tests have a real pack
// without building one. Idempotent: running it twice replaces the same pack.
//   npx tsx scripts/seed-fixture-pack.ts
import { readFileSync } from "node:fs";
import { getDb } from "@/server/db";
import { finishPack, startPack } from "@/server/db/packs-repo";
import type { PackManifest } from "@/lib/domain/pack";
import type { Place } from "@/lib/domain/place";

const { manifest, places } = JSON.parse(readFileSync(new URL("../tests/fixtures/packs/pune-khandala.json", import.meta.url), "utf8")) as { manifest: PackManifest; places: Place[] };
const db = await getDb();
await startPack(db, { id: manifest.id, requestKey: `fixture:${manifest.id}`, type: manifest.type, name: manifest.name, bbox: manifest.bbox, languages: manifest.languages, version: manifest.version });
const m = await finishPack(db, manifest.id, places);
console.log(`seeded ${m.id}: ${m.placeCount} places in ${m.chunkCount} chunk(s)`);
process.exit(0);
