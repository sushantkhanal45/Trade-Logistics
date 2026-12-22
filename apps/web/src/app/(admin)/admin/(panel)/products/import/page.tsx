import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/dal";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { ProductImport } from "@/components/admin/ProductImport";

export const metadata = { title: "Import products | Admin" };

export default function ImportProductsPage() {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/products">Products</BackLink>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Import and export</h1>
      <p className="mt-2 max-w-[65ch] text-muted-foreground">Add or update many products at once from a spreadsheet.</p>
      <Suspense fallback={<ContentSkeleton />}>
        <ImportForm />
      </Suspense>
    </div>
  );
}

async function ImportForm() {
  await requireAdmin();
  return <ProductImport />;
}
