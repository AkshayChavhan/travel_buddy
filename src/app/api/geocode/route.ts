import { connection } from "next/server";
import { parseNominatim } from "@/lib/download/geocode";

// GET /api/geocode?q=Lonavala → up to 5 hits. Proxies Nominatim with the
// User-Agent its policy requires and one request at a time per server.
let last = 0;
let queue: Promise<void> = Promise.resolve();
const MIN_GAP_MS = 1_100;

export async function GET(req: Request) {
  await connection();
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return Response.json([]);
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&limit=5&countrycodes=in`;
  const run = queue.then(async () => {
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    const res = await fetch(url, { headers: { "User-Agent": "travel-buddy/0.1 (pack downloads)", Accept: "application/json" } });
    if (!res.ok) throw new Error(`Nominatim ${res.status}`);
    return parseNominatim(await res.json());
  });
  queue = run.then(() => undefined, () => undefined);
  try {
    return Response.json(await run, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
