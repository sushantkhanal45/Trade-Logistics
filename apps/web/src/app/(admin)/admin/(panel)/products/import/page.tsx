import { Suspense } from "react";
import { removeDemoProducts } from "@/actions/admin/products";
import { requireAdmin } from "@/lib/auth/dal";
import { getDemoProducts } from "@/lib/admin/products";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { DeleteSection } from "@/components/admin/DeleteSection";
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
  const demo = await getDemoProducts();
  return (
    <>
      <ProductImport />
      {/* Shown only while the seed's sample products are still in the catalogue. */}
      {demo.count > 0 && (
        <DeleteSection
          className="mt-6"
          title={`Demo products (${demo.count})`}
          description={
            <>
              <p>
                These sample products were added so the site had something to show. Remove them once the real products are
                in. Products you added yourself are not touched.
              </p>
              <p className="mt-2">{demo.names.join(", ")}.</p>
            </>
          }
          button="Remove demo products"
          question={demo.count === 1 ? "Remove the demo product?" : `Remove all ${demo.count} demo products?`}
          warning="Their photos go too. Products you added yourself are not touched. This can't be undone."
          confirm={`Yes, remove ${demo.count === 1 ? "it" : `all ${demo.count}`}`}
          pendingLabel="Removing…"
          action={removeDemoProducts}
        />
      )}
    </>
  );
}
