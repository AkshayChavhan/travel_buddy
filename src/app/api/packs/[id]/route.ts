import { connection } from "next/server";
import { getDb } from "@/server/db";
import { getPack, toManifest } from "@/server/db/packs-repo";

// GET /api/packs/:id → the manifest (what the phone downloads first).
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection(); // Cache Components: answer at request time, never prerender from the database at build
  const { id } = await ctx.params;
  const row = await getPack(await getDb(), id);
  if (!row) return Response.json({ error: "Not found" }, { status: 404 });
  if (row.status !== "ready") return Response.json({ status: row.status, error: row.error }, { status: 409 });
  return Response.json(toManifest(row), { headers: { "Cache-Control": "public, max-age=3600" } });
}
