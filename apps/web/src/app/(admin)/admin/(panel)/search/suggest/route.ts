import { NextResponse, type NextRequest } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/dal";
import { searchAdmin, SUGGEST_PER_GROUP } from "@/lib/admin/search";

/**
 * Search-as-you-type for the admin: GET /admin/search/suggest?q=… returns a few
 * records of each kind. Signed-in admins only (it sits under /admin, where the session
 * cookie is sent); buyers' details are never cached.
 */
export async function GET(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Sign in again." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const result = await searchAdmin(q, SUGGEST_PER_GROUP);
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
