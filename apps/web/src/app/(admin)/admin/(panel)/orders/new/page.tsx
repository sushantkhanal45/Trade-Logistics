import { Suspense } from "react";
import { createWhatsAppOrder } from "@/actions/admin/new-order";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDb } from "@/lib/db";
import { countryOptions } from "@/lib/countries";
import { CategoryModel, ProductModel } from "@/models";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { NewOrderForm, type ProductOption } from "@/components/admin/NewOrderForm";

export const metadata = { title: "Add WhatsApp order | Admin" };

export default function NewOrderPage() {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/orders">Orders</BackLink>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Add WhatsApp order</h1>
      <p className="mt-1 max-w-2xl text-muted-foreground">
        For an order a buyer placed in a WhatsApp chat. It gets an order number, a row in the sheet and, once paid, an
        invoice, like a website order. You then send the buyer their order page link.
      </p>
      <Suspense fallback={<ContentSkeleton />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await requireAdmin();
  await connectDb();
  const [products, categories] = await Promise.all([
    ProductModel.find().select("nameEn unit estimatedPricePaisa inStock status categoryId").sort({ nameEn: 1 }).lean(),
    CategoryModel.find().select("nameEn sortOrder").sort({ sortOrder: 1, nameEn: 1 }).lean(),
  ]);
  const categoryName = new Map(categories.map((c) => [c._id.toString(), c.nameEn]));
  const order = new Map(categories.map((c, i) => [c._id.toString(), i]));
  const options: ProductOption[] = products
    .map((p) => ({
      id: p._id.toString(),
      name: p.nameEn,
      unit: p.unit,
      pricePaisa: p.estimatedPricePaisa ?? null,
      inStock: p.inStock !== false,
      published: p.status === "PUBLISHED",
      category: categoryName.get(p.categoryId.toString()) ?? "Other",
      categoryOrder: order.get(p.categoryId.toString()) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => a.categoryOrder - b.categoryOrder || a.name.localeCompare(b.name));

  return (
    <div className="mt-8">
      <NewOrderForm action={createWhatsAppOrder} products={options} countries={countryOptions("en")} />
    </div>
  );
}
