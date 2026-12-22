"use server";

import mongoose, { Types } from "mongoose";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { deliverOutbox, enqueueEmail, enqueueSheetSync } from "@/lib/outbox";
import { nextReference } from "@/lib/reference-number";
import { fieldErrors, HONEYPOT_FIELD, type FieldErrors } from "@/lib/validation/common";
import { quoteSchema } from "@/lib/validation/quote";
import { ProductModel, QuoteRequestModel } from "@/models";

export type QuoteFormState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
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

  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues) };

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

    // The request and its Google Sheet job are saved together (FR-17); the sheet is
    // written after the response, and retried later if Google is unreachable.
    const refNo = await mongoose.connection.transaction(async (session) => {
      const refNo = await nextReference("RFQ", session);
      const [quote] = await QuoteRequestModel.create(
        [
          {
            refNo,
            name: data.name,
            mobile: data.mobile,
            email: data.email,
            businessName: data.businessName,
            deliveryLocation: data.deliveryLocation,
            message: data.message,
            items,
          },
        ],
        { session },
      );
      await enqueueSheetSync("QuoteRequest", quote._id.toString(), session);
      await enqueueEmail("owner.quote", quote._id.toString(), session); // FR-10
      return refNo;
    });
    after(deliverOutbox);

    return { status: "success", refNo };
  } catch (err) {
    console.error("submitQuote failed", err);
    return { status: "error" };
  }
}
