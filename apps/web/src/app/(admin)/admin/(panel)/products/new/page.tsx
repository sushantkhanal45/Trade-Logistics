import { Suspense } from "react";
import { saveProduct } from "@/actions/admin/products";
import { can, requireAdmin } from "@/lib/auth/dal";
import { getCategoryOptions } from "@/lib/admin/products";
import { ProductForm } from "@/components/admin/ProductForm";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Add product | Admin" };

export default function NewProductPage() {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/products">Products</BackLink>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Add product</h1>
      <p className="mt-1 text-muted-foreground">New products start as drafts. Publish when the details are checked.</p>
      <Suspense fallback={<ContentSkeleton />}>
        <NewProductForm />
      </Suspense>
    </div>
  );
}

async function NewProductForm() {
  const admin = await requireAdmin();
  const categories = await getCategoryOptions();
  return (
    <div className="mt-8">
      <ProductForm action={saveProduct.bind(null, null)} categories={categories} product={null} canEditPrices={can(admin, "editPrices")} />
    </div>
  );
}
