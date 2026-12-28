import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { notFound } from "next/navigation";
import { updateOrder } from "@/actions/admin/orders";
import { getOrder, type OrderDetail } from "@/lib/admin/orders";
import { formatDateTime, formatQuantity, phoneDigits } from "@/lib/admin/format";
import { BackLink } from "@/components/admin/BackLink";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { OrderActions } from "@/components/admin/OrderActions";
import { BuyerLinkButton } from "@/components/admin/BuyerLinkButton";
import { issueBuyerLink } from "@/actions/admin/new-order";
import { OrderItemsEditor } from "@/components/admin/OrderItemsEditor";
import { ITEMS_EDITABLE } from "@/lib/admin/order-workflow";
import { buyerMessage, buyerMessageHref, MESSAGE_BUTTON_LABELS, messageKindFor } from "@/lib/admin/buyer-messages";
import { OrderStatusBadge } from "@/components/admin/OrderStatusBadge";
import { ContactActions, Detail, Missing, Section } from "@/components/admin/leads";
import { buttonClass } from "@/components/admin/form";
import { site } from "@/config/site";

export const metadata = { title: "Order | Admin" };

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="max-w-[1100px]">
      <BackLink href="/admin/orders">Orders</BackLink>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <OrderDetailView params={params} />
      </Suspense>
    </div>
  );
}

async function OrderDetailView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  const { overdue } = order;
  const place = [order.address, order.city, order.region, order.postalCode, order.abroad ? order.countryLabel : null].filter(Boolean).join(", ");

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{order.customerName}</h1>
        <OrderStatusBadge status={order.status} overdue={overdue} />
      </div>
      <p className="mt-1 text-muted-foreground">
        <span className="font-mono text-sm">{order.orderNo}</span> · {order.source === "WHATSAPP" ? "WhatsApp order, entered" : "placed"}{" "}
        {formatDateTime(order.createdAt)}
        {order.abroad && <> · <span className="font-medium text-foreground">{order.countryLabel}</span></>}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="flex flex-col gap-6">
          <Section title="Customer">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Name">{order.customerName}</Detail>
              <Detail label="Phone">
                <span className="tabular-nums">{order.mobile}</span>
              </Detail>
              <Detail label="Email">{order.email ?? <Missing />}</Detail>
              <Detail label="Country">{order.countryLabel}</Detail>
              <Detail label={order.fulfilment === "PICKUP" ? "Pickup" : "Deliver to"} className="sm:col-span-2">
                {order.fulfilment === "PICKUP" ? "Collects from Kapilvastu" : place || <Missing />}
              </Detail>
              {order.preferredDate && (
                <Detail label={order.fulfilment === "PICKUP" ? "Preferred pickup date" : "Preferred delivery date"}>
                  {order.preferredDate}
                </Detail>
              )}
              <Detail label={order.source === "WHATSAPP" ? "Ordered" : "Agreed at checkout"}>
                {order.source === "WHATSAPP" ? (
                  "On WhatsApp"
                ) : order.termsAccepted || order.whatsappConsent ? (
                  [order.termsAccepted && "Terms and refund policy", order.whatsappConsent && "WhatsApp contact"].filter(Boolean).join(", ")
                ) : (
                  <Missing />
                )}
              </Detail>
              {order.notes && (
                <Detail label="Buyer's notes" className="sm:col-span-2">
                  <span className="whitespace-pre-wrap">{order.notes}</span>
                </Detail>
              )}
            </dl>
            <ContactActions mobile={order.mobile} email={order.email} name={order.customerName} refNo={order.orderNo} subject="order" />
          </Section>

          <Section title={`Items (${order.items.length})`} flush>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-border text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-medium">Product</th>
                    <th scope="col" className="hidden px-5 py-3 text-right font-medium sm:table-cell">Quantity</th>
                    <th scope="col" className="hidden px-5 py-3 text-right font-medium sm:table-cell">Price</th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border border-b border-border">
                  {order.items.map((item, i) => (
                    <tr key={i}>
                      <td className="px-5 py-3">
                        {item.productId ? (
                          <Link href={`/admin/products/${item.productId}`} className="font-medium hover:text-primary hover:underline">
                            {item.name}
                          </Link>
                        ) : (
                          <span className="font-medium">{item.name}</span>
                        )}
                        {/* Phones: the two hidden columns read as one line under the name. */}
                        <span className="block text-muted-foreground tabular-nums sm:hidden">
                          {formatQuantity(item.quantity, item.unit)} at {npr(item.unitPricePaisa)}
                        </span>
                      </td>
                      <td className="hidden px-5 py-3 text-right whitespace-nowrap tabular-nums sm:table-cell">
                        {formatQuantity(item.quantity, item.unit)}
                      </td>
                      <td className="hidden px-5 py-3 text-right whitespace-nowrap tabular-nums sm:table-cell">
                        {npr(item.unitPricePaisa)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap tabular-nums">{npr(item.lineTotalPaisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 px-5 pt-3 pb-4 text-sm tabular-nums">
              <dt className="text-muted-foreground">Subtotal (estimated prices)</dt>
              <dd className="text-right">{npr(order.subtotalPaisa)}</dd>
              <dt className="text-muted-foreground">{order.abroad ? "Freight and export charges" : "Delivery"}</dt>
              <dd className="text-right">
                {order.deliveryConfirmed ? npr(order.deliveryChargePaisa) : <span className="text-muted-foreground">Not set</span>}
              </dd>
              <dt className="font-medium">Total</dt>
              <dd className="text-right font-semibold">{npr(order.totalPaisa)}</dd>
            </dl>
            {ITEMS_EDITABLE.includes(order.status) && (
              <OrderItemsEditor
                action={updateOrder.bind(null, order.id)}
                status={order.status}
                lines={order.items}
                deliveryChargePaisa={order.deliveryChargePaisa}
                totalPaisa={order.totalPaisa}
                paymentReported={order.status === "PAYMENT_SUBMITTED"}
              />
            )}
          </Section>

          <Section title="Payment">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Detail label="Method">QR</Detail>
              <Detail label="Transaction ID">{order.transactionId ? <span className="font-mono">{order.transactionId}</span> : <Missing />}</Detail>
              {order.verifiedAt && (
                <Detail label="Confirmed" className="sm:col-span-2">
                  {order.verifiedBy}, {formatDateTime(order.verifiedAt)}
                </Detail>
              )}
              {order.manualBillNo && <Detail label="Bill number">{order.manualBillNo}</Detail>}
              {order.invoice && (
                <Detail label="Invoice" className="sm:col-span-2">
                  {/* A real button, so it doesn't read as plain text. */}
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Link
                      href={`/admin/orders/${order.id}/invoice`}
                      className={`${buttonClass.outline} border-primary/40 text-primary hover:bg-primary/5`}
                    >
                      <FileText aria-hidden className="size-5" />
                      View invoice
                    </Link>
                    <span className="text-sm text-muted-foreground">
                      <span className="font-mono">{order.invoice.invoiceNo}</span>
                      {order.invoice.status === "CANCELLED" && " (cancelled)"}
                    </span>
                  </span>
                </Detail>
              )}
              {order.expiresAt && order.status === "PENDING_PAYMENT" && (
                <Detail label="Pay by">
                  <span className={overdue ? "font-medium text-destructive" : undefined}>
                    {formatDateTime(order.expiresAt)}
                    {overdue && " (overdue)"}
                  </span>
                </Detail>
              )}
              {order.rejectionReason && order.status === "PENDING_PAYMENT" && (
                <Detail label="Last payment not found" className="sm:col-span-2">
                  {order.rejectionReason}
                </Detail>
              )}
            </dl>
          </Section>
        </div>

        <aside className="flex flex-col gap-6 xl:sticky xl:top-10">
          <Section title="Next">
            <OrderActions
              action={updateOrder.bind(null, order.id)}
              status={order.status}
              fulfilment={order.fulfilment}
              abroad={order.abroad}
              subtotalPaisa={order.subtotalPaisa}
              deliveryChargePaisa={order.deliveryChargePaisa}
              deliveryConfirmed={order.deliveryConfirmed}
              transactionId={order.transactionId}
              overdue={overdue}
              paymentWindowHours={site.paymentWindowHours}
              buyerMessage={buyerUpdate(order)}
            />
          </Section>
          {!["CANCELLED", "REFUNDED"].includes(order.status) && (
            <Section title="Buyer's order page">
              <p className="mb-4 text-sm text-muted-foreground">Where the buyer pays, sends the transaction ID and finds the invoice.</p>
              <BuyerLinkButton action={issueBuyerLink.bind(null, order.id)} />
            </Section>
          )}
          <Section title="Activity">
            <ol className="flex flex-col gap-4 text-sm">
              {order.activity.map((a) => (
                <li key={a.id}>
                  <p>
                    <span className="font-medium">{a.actor}</span> {a.summary}
                  </p>
                  {a.note && <p className="mt-1 rounded-md bg-muted px-3 py-2 leading-relaxed whitespace-pre-wrap">{a.note}</p>}
                  <p className="mt-1 text-muted-foreground tabular-nums">{formatDateTime(a.at)}</p>
                </li>
              ))}
              <li>
                <p>{order.source === "WHATSAPP" ? "Ordered on WhatsApp" : "Placed on the website"}</p>
                <p className="text-muted-foreground tabular-nums">{formatDateTime(order.createdAt)}</p>
              </li>
            </ol>
          </Section>
        </aside>
      </div>
    </>
  );
}

/** The WhatsApp update that fits where the order is now (FR-15), in the buyer's language. */
function buyerUpdate(order: OrderDetail): { label: string; href: string } | null {
  const kind = messageKindFor(order);
  if (!kind) return null;
  // Activity is newest first, so this is the reason for the current cancel or refund.
  const closing = order.activity.find((a) => a.action === (order.status === "REFUNDED" ? "order.refund" : "order.cancel"));
  const text = buyerMessage(kind, {
    ...order,
    invoiceNo: order.invoice?.status === "ISSUED" ? order.invoice.invoiceNo : null,
    closingReason: closing?.note ?? null,
  });
  return { label: MESSAGE_BUTTON_LABELS[kind], href: buyerMessageHref(phoneDigits(order.mobile), text) };
}
