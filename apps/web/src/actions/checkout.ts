"use server";

import mongoose from "mongoose";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { deliverOutbox, enqueueBuyerConfirmation, enqueueEmail, enqueuePush, enqueueSheetSync } from "@/lib/outbox";
import { orderAlertKey } from "@/lib/admin/alert-text";
import { getProductsByIds } from "@/lib/catalog";
import { findLineProblems, priceLines, type LineProblem } from "@/lib/checkout-lines";
import { HOME_COUNTRY } from "@/lib/countries";
import { parseDay } from "@/lib/calendar-day";
import { paymentDeadline } from "@/lib/payment-window";
import { newAccessToken } from "@/lib/order";
import { seal, secretBoxConfigured } from "@/lib/secret-box";
import { nextReference } from "@/lib/reference-number";
import { fieldErrors, HONEYPOT_FIELD, type FieldErrors } from "@/lib/validation/common";
import { checkoutSchema } from "@/lib/validation/checkout";
import { OrderModel } from "@/models";

export type { LineProblem };

export type CheckoutState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  | { status: "cartChanged"; problems: Record<string, LineProblem> }
  | { status: "priceChanged" }
  | { status: "tooMany" }
  | { status: "error" }
  | { status: "success"; orderNo: string; token: string };

/** Same phone, short window: stops a script from flooding the order list (FR-13). */
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ORDERS = 5;

/**
 * FR-13 / FR-19. Prices, stock and export permission are re-read from the catalog here;
 * the browser only says which products and how many.
 */
export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  if (formData.get(HONEYPOT_FIELD)) return { status: "error" };

  let lines: unknown;
  try {
    lines = JSON.parse(String(formData.get("lines") ?? "[]"));
  } catch {
    lines = [];
  }
  const field = (name: string) => String(formData.get(name) ?? "");
  const parsed = checkoutSchema.safeParse({
    country: field("country"),
    name: field("name"),
    phone: field("phone"),
    email: field("email"),
    fulfilment: field("fulfilment"),
    address: field("address"),
    city: field("city"),
    region: field("region"),
    postalCode: field("postalCode"),
    preferredDate: field("preferredDate"),
    notes: field("notes"),
    whatsappConsent: formData.get("whatsappConsent") === "on",
    termsAccepted: formData.get("termsAccepted") === "on",
    lines,
  });
  if (!parsed.success) return { status: "invalid", errors: fieldErrors(parsed.error.issues) };
  const data = parsed.data;
  const domestic = data.country === HOME_COUNTRY;

  try {
    await connectDb();

    const recent = await OrderModel.countDocuments({
      mobile: data.phone,
      createdAt: { $gte: new Date(Date.now() - RATE_WINDOW_MS) },
    });
    if (recent >= RATE_MAX_ORDERS) return { status: "tooMany" };

    // English names go on the order record; the admin and the Google Sheet are in English.
    const products = new Map(
      (await getProductsByIds(data.lines.map((l) => l.productId), "en")).map((p) => [p.id, p]),
    );

    const problems = findLineProblems(data.lines, products, domestic);
    if (Object.keys(problems).length) return { status: "cartChanged", problems };

    const { items, subtotalPaisa } = priceLines(data.lines, products);

    // The buyer confirmed the total they saw; if a price moved since, show the new one first.
    if (Number(formData.get("seenSubtotalPaisa")) !== subtotalPaisa) return { status: "priceChanged" };

    const { token, hash } = newAccessToken();
    // The order and its Google Sheet job are saved together (FR-17); the row is written
    // after the response, and retried later if Google is unreachable.
    const orderNo = await mongoose.connection.transaction(async (session) => {
      const orderNo = await nextReference("PITL", session);
      const [order] = await OrderModel.create(
        [
          {
            orderNo,
            accessTokenHash: hash,
            // Kept encrypted for later emails to the buyer; without the secret, they go without a link.
            ...(secretBoxConfigured() && { accessTokenSealed: seal({ token }) }),
            // Domestic orders pay now by QR; international ones wait for freight and export checks (FR-19).
            status: domestic ? "PENDING_PAYMENT" : "AWAITING_CONFIRMATION",
            locale: field("locale") === "ne" ? "ne" : "en",
            customerName: data.name,
            mobile: data.phone,
            email: data.email,
            country: data.country,
            fulfilment: data.fulfilment,
            address: data.address,
            city: data.city,
            region: data.region,
            postalCode: data.postalCode,
            preferredDate: data.preferredDate ? parseDay(data.preferredDate) : undefined,
            notes: data.notes,
            paymentMethod: "QR",
            items,
            subtotalPaisa,
            deliveryChargePaisa: 0,
            totalPaisa: subtotalPaisa,
            whatsappConsent: data.whatsappConsent,
            termsAccepted: data.termsAccepted,
            expiresAt: domestic ? paymentDeadline() : undefined,
          },
        ],
        { session },
      );
      // FR-10: the owner hears of every order (push first, it is the quickest); a buyer who
      // gave an email gets a confirmation.
      await enqueuePush(orderAlertKey(order._id.toString()), session);
      await enqueueSheetSync("Order", order._id.toString(), session);
      await enqueueEmail("owner.order", order._id.toString(), session);
      if (data.email) await enqueueBuyerConfirmation(order._id.toString(), token, session);
      return orderNo;
    });
    after(deliverOutbox);

    return { status: "success", orderNo, token };
  } catch (err) {
    console.error("placeOrder failed", err);
    return { status: "error" };
  }
}
