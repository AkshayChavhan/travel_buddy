import { auth } from "@/server/auth";
import { getDb } from "@/server/db";
import { entitlementFor } from "@/server/entitlement/repo";
import { signEntitlement } from "@/server/entitlement/sign";

// GET /api/entitlement → { token, status, validUntil } for the signed-in user.
// The phone stores the token and verifies it offline (PLAN 6A.4).
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return Response.json({ error: "Not signed in" }, { status: 401 });
  const found = await entitlementFor(await getDb(), userId);
  if (!found) return Response.json({ error: "Unknown user" }, { status: 401 });
  const token = await signEntitlement(userId, found.user.email, found.entitlement);
  return Response.json({ token, status: found.entitlement.status, validUntil: found.entitlement.validUntil.toISOString() }, { headers: { "Cache-Control": "no-store" } });
}
