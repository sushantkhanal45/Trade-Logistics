import { getCurrentAdmin } from "@/lib/auth/dal";
import { exportProductsCsv, templateCsv } from "@/lib/admin/product-import";

/**
 * GET /admin/products/export: every product as CSV, to edit in Excel and import again.
 * GET /admin/products/export?template=1: the header and one example row.
 */
export async function GET(request: Request) {
  if (!(await getCurrentAdmin())) return new Response("Sign in first.", { status: 401 });

  const template = new URL(request.url).searchParams.has("template");
  const body = template ? templateCsv() : await exportProductsCsv();
  const date = new Date().toISOString().slice(0, 10);
  const name = template ? "products-template.csv" : `products-${date}.csv`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
