import { z } from "zod";
import { getDb } from "@/server/db";
import { buildPack } from "@/server/pipeline/build-pack";

// POST { name, bbox: [west, south, east, north], languages?: ["en","hi"] }
// Builds (or reuses) a region pack and returns its manifest. Builds take
// seconds to minutes, so the route allows a long execution window.
export const maxDuration = 300;

const Body = z.object({
  name: z.string().min(1).max(80),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  languages: z.array(z.enum(["en", "hi", "mr"])).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request", issues: parsed.error.issues }, { status: 400 });
  try {
    const { manifest, reused } = await buildPack({ type: "region", ...parsed.data }, { db: await getDb() });
    return Response.json({ manifest, reused });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return Response.json({ error: message }, { status: message.includes("too large") ? 400 : 502 });
  }
}
