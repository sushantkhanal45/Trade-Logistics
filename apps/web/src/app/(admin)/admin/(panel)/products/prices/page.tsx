import { Suspense } from "react";
import { getCategoryOptions, getPriceTable } from "@/lib/admin/products";
import { CatalogTabs } from "@/components/admin/CatalogTabs";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { PriceTable } from "@/components/admin/PriceTable";

export const metadata = { title: "Prices | Admin" };

/** Quick price table (FR-09): prices, minimum orders and stock for many products at once. */
export default function PricesPage({ searchParams }: PageProps<"/admin/products/prices">) {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-3xl font-semibold tracking-tight">Prices</h1>
      <CatalogTabs current="prices" />
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <Table searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Table({ searchParams }: Pick<PageProps<"/admin/products/prices">, "searchParams">) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const filters = { q: pick("q"), category: pick("category") };
  const [{ rows, total }, categories] = await Promise.all([getPriceTable(filters), getCategoryOptions()]);
  return (
    <PriceTable
      rows={rows}
      total={total}
      categories={categories.map(({ id, name }) => ({ id, name }))}
      filters={filters}
    />
  );
}
