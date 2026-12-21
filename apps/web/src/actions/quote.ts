"use server";

import { Types } from "mongoose";
import { connectDb } from "@/lib/db";
import { nextReference } from "@/lib/reference-number";
import { HONEYPOT_FIELD, quoteSchema, type FieldErrorKey } from "@/lib/validation/quote";
import { ProductModel, QuoteRequestModel } from "@/models";

export type QuoteFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: Partial<Record<string, FieldErrorKey>> }
  | { status: "error" }
  | { status: "success"; refNo: string };

/**
 * FR-03 Request a Quote. Validates again on the server (the client check is a convenience),
 * re-reads product names and units from the catalog, and stores the request with a reference number.
 */
export async function submitQuote(_prev: QuoteFormState, formData: FormData): Promise<QuoteFormState> {
  // Bots fill every field; pretend success so they don't retry.
  if (formData.get(HONEYPOT_FIELD)) return { status: "success", refNo: "RFQ-0000-00-00000" };

  let items: unknown;
  try {
    items = JSON.parse(String(formData.get("items") ?? "[]"));
  } catch {
    items = [];
  }

  const parsed = quoteSchema.safeParse({
    name: formData.get("name") ?? "",
    mobile: formData.get("mobile") ?? "",
    email: formData.get("email") ?? "",
    businessName: formData.get("businessName") ?? "",
    deliveryLocation: formData.get("deliveryLocation") ?? "",
    message: formData.get("message") ?? "",
    items,
  });

  if (!parsed.success) {
    const errors: Partial<Record<string, FieldErrorKey>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      errors[key] ??= issue.message as FieldErrorKey;
    }
    return { status: "invalid", errors };
  }

  const data = parsed.data;

  try {
    await connectDb();

    // Trust the catalog, not the browser, for product names and units.
    const ids = data.items.flatMap((i) => (i.productId ? [i.productId] : []));
    const products = ids.length
      ? await ProductModel.find({ _id: { $in: ids }, status: "PUBLISHED" })
          .select({ nameEn: 1, unit: 1 })
          .lean()
      : [];
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const items = data.items.map((item) => {
      const product = item.productId ? byId.get(item.productId) : undefined;
      return product
        ? { productId: new Types.ObjectId(item.productId), name: product.nameEn, unit: product.unit, quantity: item.quantity }
        : { name: item.name, unit: item.unit, quantity: item.quantity };
    });

    const refNo = await nextReference("RFQ");
    await QuoteRequestModel.create({
      refNo,
      name: data.name,
      mobile: data.mobile,
      email: data.email,
      businessName: data.businessName,
      deliveryLocation: data.deliveryLocation,
      message: data.message,
      items,
    });

    return { status: "success", refNo };
  } catch (err) {
    console.error("submitQuote failed", err);
    return { status: "error" };
  }
}
