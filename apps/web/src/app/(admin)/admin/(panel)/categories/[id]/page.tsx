import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { deleteCategory, saveCategory } from "@/actions/admin/categories";
import { getCategoryForEdit } from "@/lib/admin/categories";
import { CategoryForm, DeleteCategory } from "@/components/admin/CategoryForm";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Edit category | Admin" };

export default function EditCategoryPage({ params, searchParams }: PageProps<"/admin/categories/[id]">) {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/categories">Categories</BackLink>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <EditCategory params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function EditCategory({ params, searchParams }: Pick<PageProps<"/admin/categories/[id]">, "params" | "searchParams">) {
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const category = await getCategoryForEdit(id);
  if (!category) notFound();

  return (
    <>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{category.nameEn}</h1>
      {created === "1" && (
        <p role="status" className="mt-4 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-primary">
          Category created. Add products to it from the product form.
        </p>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
        <CategoryForm action={saveCategory.bind(null, category.id)} category={category} />

        <aside className="flex flex-col gap-4 xl:sticky xl:top-10">
          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-semibold">Products</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {category.productCount === 0 ? "None yet." : `${category.productCount} in this category.`}
            </p>
            <div className="mt-3 flex flex-col items-start gap-1 text-sm">
              {category.productCount > 0 && (
                <Link href={`/admin/products?category=${category.id}`} className="-my-1 py-3 text-primary hover:underline">
                  See its products
                </Link>
              )}
              {category.isPublished && (
                <Link href={`/en/products/${category.slug}`} target="_blank" className="-my-1 py-3 text-primary hover:underline">
                  View on website
                </Link>
              )}
            </div>
          </section>
          <DeleteCategory
            name={category.nameEn}
            action={deleteCategory.bind(null, category.id)}
            productCount={category.productCount}
          />
        </aside>
      </div>
    </>
  );
}
