import { z } from "zod";
import { getDb } from "@/server/db";
import { buildPack } from "@/server/pipeline/build-pack";

// POST { name, center: [lng, lat], radiusKm?, languages? }
export const maxDuration = 300;

const Body = z.object({
  name: z.string().min(1).max(80),
  center: z.tuple([z.number(), z.number()]),
  radiusKm: z.number().min(1).max(25).optional(),
  languages: z.array(z.enum(["en", "hi", "mr"])).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  try {
    const { manifest, reused } = await buildPack({ type: "city", ...parsed.data }, { db: await getDb() });
    return Response.json({ manifest, reused });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return Response.json({ error: message }, { status: message.includes("too large") ? 400 : 502 });
  }
}
