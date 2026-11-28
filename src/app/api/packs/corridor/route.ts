import { z } from "zod";
import { getDb } from "@/server/db";
import { buildPack } from "@/server/pipeline/build-pack";

// POST { from: [lng, lat], to: [lng, lat], bufferKm?, name?, languages? }
export const maxDuration = 300;

const Body = z.object({
  name: z.string().min(1).max(80).optional(),
  from: z.tuple([z.number(), z.number()]),
  to: z.tuple([z.number(), z.number()]),
  bufferKm: z.number().min(2).max(30).optional(),
  languages: z.array(z.enum(["en", "hi", "mr"])).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  try {
    const { manifest, reused } = await buildPack({ type: "corridor", ...parsed.data }, { db: await getDb() });
    return Response.json({ manifest, reused });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return Response.json({ error: message }, { status: message.includes("too large") ? 400 : 502 });
  }
}
