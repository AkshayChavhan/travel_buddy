import { db } from "@/lib/db";
import { upsertPlaces } from "@/lib/db/queries";
import { routeToFixes } from "@/lib/engine/replay";
import { replayGeoSource } from "@/lib/guide/geo-source";
import { DEMO_ROUTE } from "./demo-route";
import { SAMPLE_PACK_ID, samplePlaces } from "./sample-pack";

// "Try a demo drive": loads the hand-written sample pack and replays a drive
// along the expressway faster than real time. Lets anyone see and hear the
// guide at a desk, and gives the end-to-end test a deterministic run.
export const DEMO_SPEEDUP = 10;

export async function loadDemoPack() {
  await db.packs.put({
    id: SAMPLE_PACK_ID,
    type: "corridor",
    name: "Demo: Kamshet to Khandala",
    bbox: [73.35, 18.6, 73.65, 18.85],
    placeCount: samplePlaces.length,
    chunkCount: 1,
    sizeBytes: 0,
    version: "demo",
    builtAt: "2026-11-28",
    languages: ["en"],
    status: "ready",
    chunksDone: 1,
    downloadedAt: new Date().toISOString(),
  });
  await upsertPlaces(db, samplePlaces);
}

export function demoGeoSource(speedKmh = 80, speedup = DEMO_SPEEDUP) {
  return replayGeoSource(routeToFixes(DEMO_ROUTE, { speedKmh, startAt: Date.now() }), speedup);
}
