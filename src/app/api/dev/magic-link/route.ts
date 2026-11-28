import { connection } from "next/server";
import { devLinksEnabled, takeDevLink } from "@/server/auth/dev-links";

// GET /api/dev/magic-link?email=a@b.c → { url } for the last link sent to
// that address. Exists only with AUTH_DEV_LINKS=1 (tests, local dev without
// an email key); otherwise it is a 404 like any unknown route.
export async function GET(req: Request) {
  await connection();
  if (!devLinksEnabled()) return new Response("Not found", { status: 404 });
  const email = new URL(req.url).searchParams.get("email");
  const url = email ? takeDevLink(email) : null;
  if (!url) return Response.json({ error: "No link for that address yet" }, { status: 404 });
  return Response.json({ url });
}
