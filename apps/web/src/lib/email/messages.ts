import "server-only";
import { isValidObjectId } from "mongoose";
import { InquiryModel, InvoiceModel, OrderModel, QuoteRequestModel } from "@/models";
import { open } from "@/lib/secret-box";
import { site } from "@/config/site";
import { isLocale, type Locale } from "@/i18n/config";
import en from "@/i18n/dictionaries/en.json";
import ne from "@/i18n/dictionaries/ne.json";
import { countryName, HOME_COUNTRY } from "@/lib/countries";
import { formatNpr, formatNumber, formatQuantity } from "@/lib/format";
import { siteUrl } from "@/lib/site-url";
import { ownerEmail, type EmailMessage } from "./resend";
import { formatDay } from "@/lib/calendar-day";

/** Every email the site sends (FR-10). Owner alerts are in English, like the admin. */
export const EMAIL_TEMPLATES = [
  "owner.order",
  "owner.payment",
  "owner.quote",
  "owner.inquiry",
  "buyer.order",
  "buyer.invoice",
  "buyer.paymentRejected",
  "buyer.totalConfirmed",
] as const;
export type EmailTemplate = (typeof EMAIL_TEMPLATES)[number];
export const isEmailTemplate = (v: string): v is EmailTemplate => (EMAIL_TEMPLATES as readonly string[]).includes(v);

/** Data that only exists when the email is queued: the buyer's order-link token. */
export type BuyerOrderPayload = { token: string };

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);

const absolute = (path: string) => new URL(path, siteUrl).href;

/** Same rule as the order page: "2 × 25 kg bag", "5 kg". */
const quantity = (q: number, unit: string, locale: Locale = "en") => formatQuantity(q, unit, locale);

type Row = [label: string, value: string | null | undefined];

/** Plain, readable mail: one column, system fonts, works without images. */
function layout(opts: { heading: string; intro?: string; rows?: Row[]; list?: string[]; button?: { label: string; href: string }; footer: string; lang: Locale }) {
  const rows = (opts.rows ?? []).filter((r): r is [string, string] => Boolean(r[1]));
  const html = `<!doctype html><html lang="${opts.lang}"><body style="margin:0;padding:24px;background:#fafaf9;font-family:-apple-system,'Segoe UI',Roboto,'Noto Sans Devanagari',Arial,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:8px;padding:28px">
<p style="margin:0 0 4px;font-size:13px;color:#047857;font-weight:600">${esc(site.name[opts.lang])}</p>
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${esc(opts.heading)}</h1>
${opts.intro ? `<p style="margin:0 0 16px;line-height:1.5">${esc(opts.intro)}</p>` : ""}
${rows.length ? `<table style="border-collapse:collapse;width:100%;margin:0 0 16px;font-size:14px">${rows.map(([l, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#475569;vertical-align:top;white-space:nowrap">${esc(l)}</td><td style="padding:4px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}</table>` : ""}
${opts.list?.length ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:14px;line-height:1.6">${opts.list.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
${opts.button ? `<p style="margin:20px 0"><a href="${esc(opts.button.href)}" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:6px">${esc(opts.button.label)}</a></p>` : ""}
<p style="margin:24px 0 0;font-size:12px;color:#475569;line-height:1.5">${esc(opts.footer)}</p>
</div></body></html>`;
  const text = [
    opts.heading,
    opts.intro,
    rows.map(([l, v]) => `${l}: ${v}`).join("\n"),
    opts.list?.map((i) => `- ${i}`).join("\n"),
    opts.button && `${opts.button.label}: ${opts.button.href}`,
    `--\n${opts.footer}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return { html, text };
}

const OWNER_FOOTER = "Sent by the website. Open the admin to act on it.";

/**
 * Builds the email for a queued job from the record as it is now. Returns null when there
 * is nothing to send: the record is gone, or a buyer email has no address or no token.
 */
export async function buildEmail(template: EmailTemplate, id: string, payload: BuyerOrderPayload | null): Promise<EmailMessage | null> {
  if (!isValidObjectId(id)) return null;

  if (template === "owner.quote") {
    const q = await QuoteRequestModel.findById(id).lean();
    if (!q) return null;
    const { html, text } = layout({
      lang: "en",
      heading: `New quote request ${q.refNo}`,
      rows: [
        ["Name", q.name],
        ["Business", q.businessName],
        ["Mobile", q.mobile],
        ["Email", q.email],
        ["Deliver to", q.deliveryLocation],
        ["Message", q.message],
      ],
      list: q.items.map((i) => `${i.name}: ${quantity(i.quantity, i.unit)}`),
      button: { label: "Open in admin", href: absolute(`/admin/quotes/${id}`) },
      footer: OWNER_FOOTER,
    });
    return { to: ownerEmail(), subject: `Quote request ${q.refNo} from ${q.name}`, html, text, replyTo: q.email ?? undefined };
  }

  if (template === "owner.inquiry") {
    const e = await InquiryModel.findById(id).lean();
    if (!e) return null;
    const kind = e.type === "TRADE" ? "Import / export enquiry" : e.type === "BUYING" ? "Buying enquiry" : "Enquiry";
    const { html, text } = layout({
      lang: "en",
      heading: `${kind} ${e.refNo}`,
      rows: [
        ["Name", e.name],
        ["Business", e.businessName],
        ["Mobile", e.mobile],
        ["Email", e.email],
        ["Goods", e.details?.goods],
        ["Quantity", e.details?.quantity],
        ["From", e.details?.origin],
        ["To", e.details?.destination],
        ["Message", e.message],
      ],
      button: { label: "Open in admin", href: absolute(`/admin/enquiries/${id}`) },
      footer: OWNER_FOOTER,
    });
    return { to: ownerEmail(), subject: `${kind} ${e.refNo} from ${e.name}`, html, text, replyTo: e.email ?? undefined };
  }

  const o = await OrderModel.findById(id).lean();
  if (!o) return null;
  const abroad = o.country !== HOME_COUNTRY;
  const npr = (paisa: number, locale: Locale = "en") => formatNpr(paisa / 100, locale);

  if (template === "owner.order") {
    const place = o.fulfilment === "PICKUP" ? "Pickup from Kapilvastu" : [o.address, o.city, o.region, o.postalCode].filter(Boolean).join(", ");
    const { html, text } = layout({
      lang: "en",
      heading: `New order ${o.orderNo}`,
      intro: abroad
        ? "International order: confirm freight and export charges in the admin before the buyer can pay."
        : `The buyer has been shown the payment QR for ${npr(o.totalPaisa)} (estimated).`,
      rows: [
        ["Name", o.customerName],
        ["Mobile", o.mobile],
        ["Email", o.email],
        ["Country", countryName(o.country, "en")],
        [o.fulfilment === "PICKUP" ? "Pickup" : "Deliver to", place],
        ["Preferred date", o.preferredDate && formatDay(o.preferredDate)],
        ["Notes", o.notes],
        ["Estimated total", npr(o.totalPaisa)],
      ],
      list: o.items.map((i) => `${i.name}: ${quantity(i.quantity, i.unit)} = ${npr(i.lineTotalPaisa)}`),
      button: { label: "Open in admin", href: absolute(`/admin/orders/${id}`) },
      footer: OWNER_FOOTER,
    });
    return { to: ownerEmail(), subject: `New order ${o.orderNo} from ${o.customerName}`, html, text, replyTo: o.email ?? undefined };
  }

  if (template === "owner.payment") {
    const { html, text } = layout({
      lang: "en",
      heading: `Payment sent for ${o.orderNo}`,
      intro: "Check that the money shows in the account, then confirm the payment in the admin. Confirming issues the invoice.",
      rows: [
        ["Name", o.customerName],
        ["Mobile", o.mobile],
        ["Transaction ID", o.transactionId],
        ["Amount", npr(o.totalPaisa)],
      ],
      button: { label: "Check payment", href: absolute(`/admin/orders/${id}`) },
      footer: OWNER_FOOTER,
    });
    return { to: ownerEmail(), subject: `Payment to check: ${o.orderNo} (${o.transactionId ?? "no ID"})`, html, text };
  }

  // Buyer emails: in the buyer's language, to the address they gave at checkout.
  if (!o.email) return null;
  const locale: Locale = isLocale(o.locale) ? o.locale : "en";
  const dict = locale === "ne" ? ne : en;
  const t = dict.email;
  const values = { name: o.customerName, orderNo: o.orderNo };
  const footer = `${dict.order.keepLink} ${fill(t.footer, { site: site.name[locale] })}`;
  const items = o.items.map((i) => `${i.name}: ${quantity(i.quantity, i.unit, locale)}`);

  // The private link: the confirmation gets the token in its payload; later emails read the
  // encrypted copy kept on the order. An order without one gets the email without a button.
  const sealed = template === "buyer.order" ? null : await OrderModel.findById(id).select("+accessTokenSealed").lean();
  const token = template === "buyer.order" ? payload?.token : open<BuyerOrderPayload>(sealed?.accessTokenSealed)?.token;
  if (template === "buyer.order" && !token) return null;
  const link = (path = "") =>
    token ? absolute(`/${locale}/order/${encodeURIComponent(o.orderNo)}${path}?t=${encodeURIComponent(token)}`) : null;
  const button = (label: string, path?: string) => {
    const href = link(path);
    return href ? { label, href } : undefined;
  };
  const withLinkNote = (text: string) => (token ? text : `${text} ${t.noLink}`);

  if (template === "buyer.invoice") {
    const invoice = await InvoiceModel.findOne({ orderId: id, status: "ISSUED" }).lean();
    if (!invoice) return null; // refunded and cancelled before the email went out
    const amount = npr(invoice.totalPaisa, locale);
    const next = o.fulfilment === "PICKUP" ? t.invoiceNextPickup : t.invoiceNextDelivery;
    const { html, text } = layout({
      lang: locale,
      heading: fill(t.invoiceHeading, { invoiceNo: invoice.invoiceNo }),
      intro: withLinkNote(`${fill(t.invoiceIntro, { ...values, amount })} ${next}`),
      rows: [
        [t.invoiceNo, invoice.invoiceNo],
        [t.amountPaid, amount],
      ],
      list: items,
      button: button(dict.order.viewInvoice, "/invoice"),
      footer,
    });
    return { to: o.email, subject: fill(t.invoiceSubject, values), html, text };
  }

  if (template === "buyer.paymentRejected") {
    // Paid or cancelled since: the buyer no longer needs to act.
    if (o.status !== "PENDING_PAYMENT") return null;
    const { html, text } = layout({
      lang: locale,
      heading: t.rejectedHeading,
      intro: withLinkNote(`${fill(t.rejectedIntro, values)} ${t.rejectedNext}`),
      rows: [
        [t.reason, o.rejectionReason],
        [dict.order.total, npr(o.totalPaisa, locale)],
      ],
      button: button(t.viewOrder),
      footer,
    });
    return { to: o.email, subject: fill(t.rejectedSubject, values), html, text };
  }

  if (template === "buyer.totalConfirmed") {
    if (o.status !== "PENDING_PAYMENT") return null;
    const total = npr(o.totalPaisa, locale);
    const { html, text } = layout({
      lang: locale,
      heading: fill(t.totalHeading, { total }),
      intro: withLinkNote(`${fill(t.totalIntro, values)} ${fill(t.totalNext, { hours: formatNumber(site.paymentWindowHours, locale) })}`),
      rows: [
        [dict.order.subtotal, npr(o.subtotalPaisa, locale)],
        [dict.order.delivery_charge, npr(o.deliveryChargePaisa ?? 0, locale)],
        [dict.order.totalConfirmed, total],
      ],
      list: items,
      button: button(t.payNow),
      footer,
    });
    return { to: o.email, subject: fill(t.totalSubject, values), html, text };
  }

  // buyer.order: the confirmation, with the link from checkout.
  const { html, text } = layout({
    lang: locale,
    heading: fill(t.orderHeading, { orderNo: o.orderNo }),
    intro: `${fill(t.greeting, { name: o.customerName })} ${
      o.status === "AWAITING_CONFIRMATION" ? t.nextConfirm : fill(t.nextPay, { hours: formatNumber(site.paymentWindowHours, locale) })
    }`,
    rows: [
      [dict.order.subtotal, npr(o.subtotalPaisa, locale)],
      [dict.order.delivery_charge, o.deliveryConfirmed ? npr(o.deliveryChargePaisa, locale) : dict.order.toConfirm],
      [o.deliveryConfirmed ? dict.order.totalConfirmed : dict.order.total, npr(o.totalPaisa, locale)],
    ],
    list: items,
    button: button(t.viewOrder),
    footer,
  });
  return { to: o.email, subject: fill(t.orderSubject, { orderNo: o.orderNo }), html, text };
}
