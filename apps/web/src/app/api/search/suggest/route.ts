import { NextResponse, type NextRequest } from "next/server";
import { suggestSearch } from "@/lib/catalog";
import { defaultLocale, isLocale } from "@/i18n/config";
import { MAX_QUERY_LENGTH } from "@/lib/search";

/**
 * Search-as-you-type for the catalogue: GET /api/search/suggest?q=bas&lang=en.
 * Public data only (published products), so it may be cached briefly by the browser.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const q = (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH);
  const lang = params.get("lang") ?? "";
  const result = await suggestSearch(q, isLocale(lang) ? lang : defaultLocale);
  return NextResponse.json(result, { headers: { "Cache-Control": "public, max-age=60" } });
}
