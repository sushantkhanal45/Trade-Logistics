import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { listCategories, type CategoryRow } from "@/lib/admin/categories";
import { buttonClass } from "@/components/admin/form";
import { CatalogTabs } from "@/components/admin/CatalogTabs";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { CategoryIcon } from "@/components/product/CategoryIcon";

export const metadata = { title: "Categories | Admin" };

export default function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  return (
    <div className="max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Categories</h1>
        <Link href="/admin/categories/new" className={buttonClass.primary}>
          <Plus aria-hidden className="size-5" strokeWidth={1.5} />
          Add category
        </Link>
      </div>
      <CatalogTabs current="categories" />
      <Suspense fallback={<ContentSkeleton />}>
        <CategoryList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryList({ searchParams }: Pick<PageProps<"/admin/categories">, "searchParams">) {
  const [{ deleted }, categories] = await Promise.all([searchParams, listCategories()]);

  return (
    <>
      {deleted === "1" && (
        <p role="status" className="mt-6 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-primary">
          Category deleted.
        </p>
      )}
      <p className="mt-6 text-muted-foreground">
        Listed in the order the website shows them. Hidden categories, and their products, are not on the website.
      </p>

      <div className="mt-4 rounded-lg border border-border bg-card">
        {categories.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">No categories yet. Add the first one.</p>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Category</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Products</th>
                  <th scope="col" className="px-5 py-3 font-medium">Website</th>
                  <th scope="col" className="px-5 py-3 font-medium">Cart</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {categories.map((c) => (
                  <tr key={c.id} className="group relative transition-colors hover:bg-muted/60">
                    <td className="px-5 py-3">
                      <Name category={c} />
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      <Products category={c} />
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Shown category={c} />
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {c.cartBlocked ? <span className="font-medium">Quote only</span> : <span className="text-muted-foreground">Allowed</span>}
                    </td>
                    <td className="px-5 py-3 text-right text-muted-foreground tabular-nums">{c.sortOrder}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-border md:hidden">
              {categories.map((c) => (
                <li key={c.id} className="group relative px-4 py-4 hover:bg-muted/60">
                  <Name category={c} />
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 pl-14 text-sm">
                    <Shown category={c} />
                    {c.cartBlocked && <span className="font-medium">Quote only</span>}
                    <span className="text-muted-foreground">
                      <Products category={c} />
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}

/** Icon and names; the link's ::after makes the whole row or card clickable. */
function Name({ category: c }: { category: CategoryRow }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-muted text-primary">
        <CategoryIcon name={c.icon} className="size-5" />
      </span>
      <div className="min-w-0">
        <Link
          href={`/admin/categories/${c.id}`}
          className="font-medium outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          {c.nameEn}
        </Link>
        {c.nameNe && (
          <span lang="ne" className="block text-sm text-muted-foreground">
            {c.nameNe}
          </span>
        )}
      </div>
    </div>
  );
}

function Products({ category: c }: { category: CategoryRow }) {
  const { total, published } = c.products;
  if (total === 0) return <span className="text-muted-foreground">No products</span>;
  return (
    <span>
      {published} published
      {total > published && <span className="text-muted-foreground"> · {total - published} draft{total - published === 1 ? "" : "s"}</span>}
    </span>
  );
}

function Shown({ category: c }: { category: CategoryRow }) {
  return c.isPublished ? <span>Shown</span> : <span className="font-medium text-destructive">Hidden</span>;
}
