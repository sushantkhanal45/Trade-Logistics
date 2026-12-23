"use server";

import mongoose, { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { connectDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { deliverOutbox, enqueueSheetSync } from "@/lib/outbox";
import { nextReference } from "@/lib/reference-number";
import { newAccessToken } from "@/lib/order";
import { seal, secretBoxConfigured } from "@/lib/secret-box";
import { parseDay } from "@/lib/calendar-day";
import { paymentDeadline } from "@/lib/payment-window";
import { siteUrl } from "@/lib/site-url";
import { phoneDigits } from "@/lib/admin/format";
import { buyerMessageHref, orderLinkMessage } from "@/lib/admin/buyer-messages";
import { buildManualItems, manualOrderErrors, manualOrderSchema, manualOrderStart, type CatalogueItem } from "@/lib/admin/manual-order";
import { AuditLogModel, OrderModel, ProductModel } from "@/models";

/** The buyer's private order page, and a WhatsApp message to send it with. */
export type BuyerLink = { orderNo: string; link: string; whatsappHref: string };

export type NewOrderState =
  | { status: "idle" }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "error"; message: string }
  | ({ status: "created"; id: string } & BuyerLink);

const orderPageLink = (locale: "en" | "ne", orderNo: string, token: string) =>
  new URL(`/${locale}/order/${orderNo}?t=${encodeURIComponent(token)}`, siteUrl).href;

/**
 * FR-04: an order taken on WhatsApp, entered by staff. It is saved like a website order
 * (order number, sheet row, buyer's order page, invoice on payment), and the buyer's
 * private link is returned once, for staff to send on WhatsApp.
 */
export async function createWhatsAppOrder(_prev: NewOrderState, formData: FormData): Promise<NewOrderState> {
  const admin = await requireAdmin();

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("order") ?? ""));
  } catch {
    return { status: "error", message: "Could not read the form. Reload the page and try again." };
  }
  const parsed = manualOrderSchema.safeParse(raw);
  if (!parsed.success) return { status: "invalid", errors: manualOrderErrors(parsed.error.issues) };
  const data = parsed.data;

  try {
    await connectDb();
    const ids = data.lines.flatMap((l) => (l.productId ? [l.productId] : []));
    const products = await ProductModel.find({ _id: { $in: ids } }).select("nameEn unit").lean();
    const catalogue = new Map<string, CatalogueItem>(products.map((p) => [p._id.toString(), { id: p._id.toString(), nameEn: p.nameEn, unit: p.unit }]));
    const built = buildManualItems(data.lines, catalogue);
    if (!built.ok) return { status: "invalid", errors: { [`lines.${built.line}.productId`]: built.message } };

    const status = manualOrderStart(data.country, data.deliveryChargePaisa);
    const deliveryChargePaisa = data.deliveryChargePaisa ?? 0;
    const totalPaisa = built.subtotalPaisa + deliveryChargePaisa;
    const { token, hash } = newAccessToken();

    const { id, orderNo } = await mongoose.connection.transaction(async (session) => {
      const orderNo = await nextReference("PITL", session);
      const [order] = await OrderModel.create(
        [
          {
            orderNo,
            source: "WHATSAPP",
            createdById: admin.id,
            accessTokenHash: hash,
            ...(secretBoxConfigured() && { accessTokenSealed: seal({ token }) }),
            status,
            locale: data.locale,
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
            items: built.items,
            subtotalPaisa: built.subtotalPaisa,
            deliveryChargePaisa,
            deliveryConfirmed: data.deliveryChargePaisa !== null,
            totalPaisa,
            expiresAt: status === "PENDING_PAYMENT" ? paymentDeadline() : undefined,
          },
        ],
        { session },
      );
      const id = order._id.toString();
      await AuditLogModel.create(
        [{ actorId: admin.id, action: "order.create", entity: "Order", entityId: id, data: { source: "WHATSAPP", to: status, totalPaisa } }],
        { session },
      );
      await enqueueSheetSync("Order", id, session); // FR-17: a row in the month's tab
      return { id, orderNo };
    });
    after(deliverOutbox);
    revalidatePath("/admin", "layout");

    const link = orderPageLink(data.locale, orderNo, token);
    const text = orderLinkMessage({ orderNo, locale: data.locale, customerName: data.name, totalPaisa, status, replaced: false }, link);
    return { status: "created", id, orderNo, link, whatsappHref: buyerMessageHref(phoneDigits(data.phone), text) };
  } catch (err) {
    console.error("createWhatsAppOrder failed", err);
    return { status: "error", message: "The order wasn't saved. Please try again." };
  }
}

export type BuyerLinkState = { status: "idle" } | { status: "error"; message: string } | ({ status: "issued" } & BuyerLink);

/**
 * A new private link for the buyer, when theirs was lost or never sent. Only the link's
 * hash is stored, so the old link can't be shown again; it stops working instead.
 */
export async function issueBuyerLink(id: string): Promise<BuyerLinkState> {
  const admin = await requireAdmin();
  if (!isValidObjectId(id)) return { status: "error", message: "This order no longer exists." };

  try {
    await connectDb();
    const { token, hash } = newAccessToken();
    const order = await mongoose.connection.transaction(async (session) => {
      const order = await OrderModel.findByIdAndUpdate(
        id,
        secretBoxConfigured()
          ? { $set: { accessTokenHash: hash, accessTokenSealed: seal({ token }) } }
          : { $set: { accessTokenHash: hash }, $unset: { accessTokenSealed: 1 } },
        { session, new: true },
      )
        .select("orderNo locale customerName mobile status totalPaisa")
        .lean();
      if (order) {
        await AuditLogModel.create([{ actorId: admin.id, action: "order.new-link", entity: "Order", entityId: id, data: {} }], { session });
      }
      return order;
    });
    if (!order) return { status: "error", message: "This order no longer exists." };
    revalidatePath(`/admin/orders/${id}`);

    const locale = order.locale === "ne" ? "ne" : "en";
    const link = orderPageLink(locale, order.orderNo, token);
    const text = orderLinkMessage(
      { orderNo: order.orderNo, locale, customerName: order.customerName, totalPaisa: order.totalPaisa, status: order.status, replaced: true },
      link,
    );
    return { status: "issued", orderNo: order.orderNo, link, whatsappHref: buyerMessageHref(phoneDigits(order.mobile), text) };
  } catch (err) {
    console.error("issueBuyerLink failed", err);
    return { status: "error", message: "No new link was made. Please try again." };
  }
}
