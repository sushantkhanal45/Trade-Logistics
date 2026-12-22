import { Suspense } from "react";
import { saveCategory } from "@/actions/admin/categories";
import { requireAdmin } from "@/lib/auth/dal";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Add category | Admin" };

export default function NewCategoryPage() {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/categories">Categories</BackLink>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Add category</h1>
      <Suspense fallback={<ContentSkeleton />}>
        <NewCategoryForm />
      </Suspense>
    </div>
  );
}

async function NewCategoryForm() {
  await requireAdmin();
  return (
    <div className="mt-8">
      <CategoryForm action={saveCategory.bind(null, null)} category={null} />
    </div>
  );
}
