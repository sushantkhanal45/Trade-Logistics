import { Suspense } from "react";
import { notFound } from "next/navigation";
import { saveProduct } from "@/actions/admin/products";
import { can, requireAdmin } from "@/lib/auth/dal";
import { getCategoryOptions, getPriceHistory, getProductForEdit } from "@/lib/admin/products";
import { formatNpr } from "@/lib/format";
import { formatDateTime } from "@/lib/admin/format";
import { ProductForm } from "@/components/admin/ProductForm";
import { BackLink } from "@/components/admin/BackLink";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Edit product | Admin" };

const npr = (paisa: number | null) => (paisa === null ? "Ask for price" : formatNpr(paisa / 100, "en"));

export default function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/products">Products</BackLink>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <EditProduct params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function EditProduct({ params, searchParams }: Pick<PageProps<"/admin/products/[id]">, "params" | "searchParams">) {
  const admin = await requireAdmin();
  const { id } = await params;
  const { created } = await searchParams;

  const [product, categories, history] = await Promise.all([
    getProductForEdit(id),
    getCategoryOptions(),
    getPriceHistory(id),
  ]);
  if (!product) notFound();

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{product.nameEn}</h1>
        <StatusBadge status={product.status} />
      </div>
      {created === "1" && (
        <p role="status" className="mt-4 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-primary">
          Product created as {product.status === "DRAFT" ? "a draft" : "published"}.
        </p>
      )}

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_300px] xl:items-start">
        <ProductForm
          action={saveProduct.bind(null, product.id)}
          categories={categories}
          product={product}
          canEditPrices={can(admin, "editPrices")}
          publicHref={product.publicPath ?? undefined}
        />

        <aside className="rounded-lg border border-border bg-card p-5 xl:sticky xl:top-10">
          <h2 className="font-semibold">Price history</h2>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No price changes yet.</p>
          ) : (
            <ol className="mt-4 flex flex-col gap-4">
              {history.map((h) => (
                <li key={h.id} className="text-sm">
                  <p className="tabular-nums">
                    <span className="text-muted-foreground line-through decoration-muted-foreground/60">{npr(h.oldPricePaisa)}</span>
                    {" → "}
                    <span className="font-medium">{npr(h.newPricePaisa)}</span>
                  </p>
                  <p className="text-muted-foreground">
                    {h.changedBy} · {formatDateTime(h.changedAt)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </>
  );
}
