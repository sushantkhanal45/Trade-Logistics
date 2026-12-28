import Link from "next/link";
import Image from "next/image";
import { Suspense, type ReactNode } from "react";
import { FileSpreadsheet, ImageOff, Plus, Search, X } from "lucide-react";
import { formatNpr } from "@/lib/format";
import { countDrafts, getCategoryOptions, listProducts, type ProductFilters, type ProductRow } from "@/lib/admin/products";
import { listPageSize } from "@/lib/admin/page-size";
import { FlashToast } from "@/components/admin/FlashToast";
import { CatalogTabs } from "@/components/admin/CatalogTabs";
import { buttonClass, inputClass } from "@/components/admin/form";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Pager } from "@/components/admin/Pager";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { FilterSelect } from "@/components/admin/FilterSelect";
import { cn } from "@/lib/utils";

export const metadata = { title: "Products | Admin" };

export default function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <div className="max-w-[1100px]">
      {/* One row on every width: adding a product is the main action here, also on a phone. */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Products</h1>
        <Link href="/admin/products/new" className={cn(buttonClass.primary, "shrink-0 px-4 sm:px-5")}>
          <Plus aria-hidden className="size-5" strokeWidth={1.5} />
          Add product
        </Link>
      </div>
      {/* The tabs read the URL (drafts view) and the draft count; until then, the plain tabs. */}
      <Suspense fallback={<CatalogTabs current="products" />}>
        <ProductTabs searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductTabs({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const [sp, drafts] = await Promise.all([searchParams, countDrafts()]);
  return <CatalogTabs current={sp.status === "DRAFT" ? "drafts" : "products"} draftCount={drafts} />;
}

async function ProductList({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  const [sp, pageSize] = await Promise.all([searchParams, listPageSize()]);
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const filters: ProductFilters = {
    q: pick("q"),
    category: pick("category"),
    status: pick("status"),
    price: pick("price"),
    stock: pick("stock"),
  };

  const [{ rows: products, total, page, pageCount }, categories] = await Promise.all([
    listProducts(filters, Number(pick("page") ?? 1), pageSize),
    getCategoryOptions(),
  ]);
  const filtered = Object.values(filters).some(Boolean);
  // The Drafts tab: the list filtered to drafts and nothing else.
  const draftsOnly = filters.status === "DRAFT" && !filters.q && !filters.category && !filters.price && !filters.stock;
  const removedDemo = Number(pick("demoRemoved"));
  const notice =
    pick("deleted") === "1"
      ? "Product deleted"
      : Number.isInteger(removedDemo) && removedDemo >= 0 && pick("demoRemoved") !== undefined
        ? `Removed ${removedDemo === 1 ? "1 demo product" : `${removedDemo} demo products`}`
        : null;

  /** Same filters, another page. */
  const pageHref = (n: number) => {
    const params = new URLSearchParams(Object.entries(filters).filter((e): e is [string, string] => Boolean(e[1])));
    if (n > 1) params.set("page", String(n));
    const qs = params.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
  };

  return (
    <>
      {notice && <FlashToast param={pick("deleted") === "1" ? "deleted" : "demoRemoved"} message={notice} />}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
        <p className="text-muted-foreground">
          {draftsOnly ? (
            <>
              {total} {total === 1 ? "draft" : "drafts"}, hidden from the website until published
            </>
          ) : (
            <>
              {total} {total === 1 ? "product" : "products"}
              {filtered && " match these filters"}
            </>
          )}
        </p>
        <Link href="/admin/products/import" className={cn(buttonClass.ghost, "-mr-3 text-primary")}>
          <FileSpreadsheet aria-hidden className="size-5" strokeWidth={1.5} />
          Import / export
        </Link>
      </div>

      {/* Phones: search, then the two selects, then the button. Tablets: search on its own row.
          Wide screens (the sidebar takes 240px from md up): one row. */}
      <form
        key={JSON.stringify(filters)}
        method="get"
        className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_200px_160px_auto]"
        role="search"
        aria-label="Filter products"
      >
        <label className="relative col-span-2 sm:col-span-3 lg:col-span-1">
          <span className="sr-only">Search products</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input name="q" type="search" defaultValue={filters.q} placeholder="Name or URL name" className={cn(inputClass, "pl-9")} />
        </label>
        <label className="min-w-0">
          <span className="sr-only">Category</span>
          <FilterSelect name="category" defaultValue={filters.category ?? ""} className={inputClass}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FilterSelect>
        </label>
        <label className="min-w-0">
          <span className="sr-only">Status</span>
          <FilterSelect name="status" defaultValue={filters.status ?? ""} className={inputClass}>
            <option value="">Any status</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </FilterSelect>
        </label>
        {/* Keep the dashboard's shortcut filters when the form is resubmitted. */}
        {filters.price && <input type="hidden" name="price" value={filters.price} />}
        {filters.stock && <input type="hidden" name="stock" value={filters.stock} />}
        <button type="submit" className={cn(buttonClass.outline, "col-span-2 sm:col-span-1")}>
          Filter
        </button>
      </form>

      {(filters.price === "none" || filters.stock === "out" || filtered) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {filters.price === "none" && <Chip>No price set</Chip>}
          {filters.stock === "out" && <Chip>Out of stock</Chip>}
          <Link href="/admin/products" className="inline-flex items-center gap-1 text-primary hover:underline">
            <X aria-hidden className="size-4" />
            Clear filters
          </Link>
        </div>
      )}

      <div className="mt-6 rounded-lg border border-border bg-card">
        {products.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">
            {draftsOnly
              ? "No drafts. Products saved with “Save as draft” wait here until they are published."
              : filtered
                ? "No products match these filters."
                : "No products yet. Add the first one."}
          </p>
        ) : (
          <>
            {/* Wide screens: a table that fits without sideways scrolling. */}
            <table className="hidden w-full text-left text-sm lg:table">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Product</th>
                  <th scope="col" className="px-5 py-3 font-medium">Category</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Est. price</th>
                  <th scope="col" className="px-5 py-3 font-medium">Stock</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p) => (
                  <tr key={p.id} className="group relative transition-colors hover:bg-muted/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Thumb src={p.thumbUrl} />
                        <div className="min-w-0">
                          <ProductLink product={p} />
                          {p.nameNe && <span lang="ne" className="block text-muted-foreground">{p.nameNe}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">{p.categoryName}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Price pricePaisa={p.pricePaisa} unit={p.unit} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <Stock inStock={p.inStock} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Narrow screens: one card per product. */}
            <ul className="divide-y divide-border lg:hidden">
              {products.map((p) => (
                <li key={p.id} className="group relative flex items-start gap-3 px-4 py-4 hover:bg-muted/60">
                  <Thumb src={p.thumbUrl} />
                  <div className="min-w-0 flex-1">
                    <ProductLink product={p} />
                    {p.nameNe && <span lang="ne" className="block text-sm text-muted-foreground">{p.nameNe}</span>}
                    <p className="mt-1 text-sm text-muted-foreground">{p.categoryName}</p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <StatusBadge status={p.status} />
                      <Stock inStock={p.inStock} />
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-sm">
                    <Price pricePaisa={p.pricePaisa} unit={p.unit} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Pager page={page} pageCount={pageCount} pageSize={pageSize} shown={products.length} total={total} href={pageHref} />
    </>
  );
}

/** The link's ::after covers the whole row or card, so anywhere is clickable;
 *  the focus ring is drawn on that overlay so keyboard users see the whole row. */
function ProductLink({ product }: { product: ProductRow }) {
  return (
    <Link
      href={`/admin/products/${product.id}`}
      className="font-medium outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
    >
      {product.nameEn}
    </Link>
  );
}

/** Cover photo, or a quiet marker so products still missing photos stand out. */
function Thumb({ src }: { src: string | null }) {
  return (
    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted text-muted-foreground">
      {src ? (
        <Image src={src} alt="" fill sizes="48px" className="object-cover" />
      ) : (
        <>
          <ImageOff aria-hidden className="size-4" />
          <span className="sr-only">No photo</span>
        </>
      )}
    </span>
  );
}

function Price({ pricePaisa, unit }: { pricePaisa: number | null; unit: string }) {
  if (pricePaisa === null) return <span className="text-muted-foreground">Ask for price</span>;
  return (
    <>
      <span className="block font-medium whitespace-nowrap tabular-nums">{formatNpr(pricePaisa / 100, "en")}</span>
      <span className="block text-muted-foreground">per {unit}</span>
    </>
  );
}

function Stock({ inStock }: { inStock: boolean }) {
  return inStock ? <span>In stock</span> : <span className="font-medium text-destructive">Out of stock</span>;
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-md border border-border bg-card px-2 py-1">{children}</span>;
}
