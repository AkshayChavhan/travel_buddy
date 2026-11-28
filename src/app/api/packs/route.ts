import { connection } from "next/server";
import { getDb } from "@/server/db";
import { listPacks, toManifest } from "@/server/db/packs-repo";

// GET /api/packs → recently built packs (the Download screen's "popular" list).
export async function GET() {
  await connection(); // request time only; the database must not be opened during the build
  const rows = await listPacks(await getDb());
  return Response.json(rows.filter((r) => r.status === "ready").map(toManifest));
}
