import { NextResponse, type NextRequest } from "next/server";
import { getCurrentAdmin } from "@/lib/auth/dal";
import { getAdminAlerts } from "@/lib/admin/order-alerts";

const noStore = { "Cache-Control": "no-store" };

/**
 * GET /admin/api/alerts?since=<"now" from the previous answer>
 *
 * The open admin asks every 30 seconds (components/admin/AdminAlerts.tsx): the "Needs action"
 * count for the menu badge and tab title, and new website orders and reported payments for
 * browser notifications. It sits under /admin because the session cookie is only sent there.
 * Session expired: 401 (no cookie at all: proxy.ts sends it to the login page), and the admin
 * stops asking.
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentAdmin())) {
    return NextResponse.json({ error: "Signed out" }, { status: 401, headers: noStore });
  }
  const raw = request.nextUrl.searchParams.get("since");
  const since = raw ? new Date(raw) : null;
  const body = await getAdminAlerts(since && !Number.isNaN(since.getTime()) ? since : null);
  return NextResponse.json(body, { headers: noStore });
}
