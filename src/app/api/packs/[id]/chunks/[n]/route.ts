import { connection } from "next/server";
import { getDb } from "@/server/db";
import { getChunk } from "@/server/db/packs-repo";

// GET /api/packs/:id/chunks/:n → up to 500 places. Immutable for a given
// pack id, so it can be cached hard.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string; n: string }> }) {
  await connection();
  const { id, n } = await ctx.params;
  const places = await getChunk(await getDb(), id, Number(n));
  if (!places) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(places, { headers: { "Cache-Control": "public, max-age=86400, immutable" } });
}
