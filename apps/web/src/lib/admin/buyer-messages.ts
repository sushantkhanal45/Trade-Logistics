import { formatNpr } from "@/lib/format";
import type { Fulfilment, OrderStatus } from "./order-workflow";

// FR-15: one-tap WhatsApp updates to the buyer, in the language they ordered in.
// Staff press the button, WhatsApp opens with the text filled in, and they send it
// from the business phone. Nothing is sent automatically (no paid WhatsApp API).
// The buyer's private order link is only known when it is made (only its hash is stored),
// so it goes out in its own message: orderLinkMessage, when staff enter a WhatsApp order
// or issue a new link.

export type BuyerMessageKind =
  | "paymentRequest"
  | "paymentNotFound"
  | "paymentVerified"
  | "dispatched"
  | "readyForPickup"
  | "cancelled"
  | "refunded";

export type MessageOrder = {
  orderNo: string;
  locale: "en" | "ne";
  customerName: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  totalPaisa: number;
  rejectionReason: string | null;
  invoiceNo: string | null;
  /** Reason staff gave when cancelling or refunding, if any. */
  closingReason: string | null;
};

/** The update that fits where the order is now; null when there is nothing to tell. */
export function messageKindFor(o: Pick<MessageOrder, "status" | "rejectionReason">): BuyerMessageKind | null {
  switch (o.status) {
    case "PENDING_PAYMENT":
    case "PLACED":
      return o.rejectionReason ? "paymentNotFound" : "paymentRequest";
    case "PAYMENT_VERIFIED":
    case "PROCESSING":
      return "paymentVerified";
    case "DISPATCHED":
      return "dispatched";
    case "READY_FOR_PICKUP":
      return "readyForPickup";
    case "CANCELLED":
      return "cancelled";
    case "REFUNDED":
      return "refunded";
    default:
      // Total not fixed yet, payment being checked, or finished: nothing to send.
      return null;
  }
}

/** Button text in the admin (staff read English). */
export const MESSAGE_BUTTON_LABELS: Record<BuyerMessageKind, string> = {
  paymentRequest: "Send payment request on WhatsApp",
  paymentNotFound: "Tell the buyer the payment wasn't found",
  paymentVerified: "Tell the buyer the payment is confirmed",
  dispatched: "Tell the buyer it's dispatched",
  readyForPickup: "Tell the buyer it's ready for pickup",
  cancelled: "Tell the buyer it's cancelled",
  refunded: "Tell the buyer it's refunded",
};

const BUSINESS = { en: "Pawan International Trade and Logistics", ne: "पवन इन्टरनेशनल ट्रेड एण्ड लजिस्टिक्स" };

/** "Reason: …" sentence, or nothing; ends with one full stop whatever staff typed. */
function reasonLine(locale: "en" | "ne", reason: string | null): string {
  const text = reason?.trim().replace(/[.।]+$/, "");
  if (!text) return "";
  const stop = /[?!]$/.test(text) ? "" : locale === "ne" ? "।" : ".";
  return locale === "ne" ? ` कारण: ${text}${stop}` : ` Reason: ${text}${stop}`;
}

export function buyerMessage(kind: BuyerMessageKind, o: MessageOrder): string {
  const total = formatNpr(o.totalPaisa / 100, o.locale);
  const n = o.orderNo;

  if (o.locale === "ne") {
    const hello = `नमस्ते ${o.customerName}, ${BUSINESS.ne}बाट।`;
    switch (kind) {
      case "paymentRequest":
        return `${hello} तपाईंको अर्डर ${n} पुष्टि भयो। तिर्नुपर्ने कुल रकम: ${total}। अर्डर गर्दा पाउनुभएको लिङ्कमा रहेको QR बाट भुक्तानी गर्नुहोस्, भुक्तानी टिप्पणीमा ${n} लेख्नुहोस् र ट्रान्ज्याक्सन आईडी त्यहीँ पठाउनुहोस्।`;
      case "paymentNotFound":
        return `${hello} अर्डर ${n} को भुक्तानी हामीले भेट्टाउन सकेनौं।${reasonLine("ne", o.rejectionReason)} कृपया ट्रान्ज्याक्सन आईडी जाँचेर अर्डरको लिङ्कमा फेरि पठाउनुहोस्, वा भुक्तानीको स्क्रिनसट यहीँ पठाउनुहोस्। कुल रकम: ${total}।`;
      case "paymentVerified": {
        const next = o.fulfilment === "PICKUP" ? "सामान लैजान तयार भएपछि हामी खबर गर्नेछौं।" : "सामान पठाएपछि हामी खबर गर्नेछौं।";
        const invoice = o.invoiceNo ? ` तपाईंको बिल ${o.invoiceNo} अर्डरको लिङ्कमा छ।` : "";
        return `${hello} अर्डर ${n} को ${total} भुक्तानी प्राप्त भयो, धन्यवाद!${invoice} ${next}`;
      }
      case "dispatched":
        return `${hello} तपाईंको अर्डर ${n} पठाइएको छ। सामान आइपुगेपछि यहीँ जानकारी दिनुहोला।`;
      case "readyForPickup":
        return `${hello} तपाईंको अर्डर ${n} लैजान तयार छ। लैजाने ठाउँ र समय मिलाउन यहीँ जवाफ दिनुहोस्, र आउँदा अर्डर नम्बर ${n} ल्याउनुहोस्।`;
      case "cancelled":
        return `${hello} तपाईंको अर्डर ${n} रद्द गरिएको छ।${reasonLine("ne", o.closingReason)} केही सोध्नु छ भने यहीँ लेख्नुहोस्।`;
      case "refunded":
        return `${hello} अर्डर ${n} को ${total} रकम फिर्ता गरिएको छ।${reasonLine("ne", o.closingReason)} रकम नआएमा यहीँ जानकारी दिनुहोस्।`;
    }
  }

  const hello = `Namaste ${o.customerName}, this is ${BUSINESS.en}.`;
  switch (kind) {
    case "paymentRequest":
      return `${hello} Your order ${n} is confirmed. Total to pay: ${total}. Please pay with the QR on your order page (the link you got when you ordered), write ${n} in the payment remarks, and send us the transaction ID there.`;
    case "paymentNotFound":
      return `${hello} We couldn't find the payment for order ${n}.${reasonLine("en", o.rejectionReason)} Please check the transaction ID and send it again on your order page, or send a screenshot of the payment here. Total: ${total}.`;
    case "paymentVerified": {
      const next = o.fulfilment === "PICKUP" ? "We'll let you know when it's ready to collect." : "We'll let you know when it's dispatched.";
      const invoice = o.invoiceNo ? ` Your invoice ${o.invoiceNo} is on your order page.` : "";
      return `${hello} We've received your payment of ${total} for order ${n}, thank you!${invoice} ${next}`;
    }
    case "dispatched":
      return `${hello} Your order ${n} has been dispatched. Please let us know here once it arrives.`;
    case "readyForPickup":
      return `${hello} Your order ${n} is ready for pickup. Reply here to arrange the place and time, and bring your order number ${n}.`;
    case "cancelled":
      return `${hello} Your order ${n} has been cancelled.${reasonLine("en", o.closingReason)} If you have any questions, reply here.`;
    case "refunded":
      return `${hello} We've refunded ${total} for order ${n}.${reasonLine("en", o.closingReason)} If it hasn't reached you, please tell us here.`;
  }
}

/** The private order page link, for a WhatsApp order just entered or a new link. */
export type LinkMessageOrder = Pick<MessageOrder, "orderNo" | "locale" | "customerName" | "totalPaisa"> & {
  status: OrderStatus;
  /** True when the link replaces one sent before. */
  replaced: boolean;
};

export function orderLinkMessage(o: LinkMessageOrder, link: string): string {
  const total = formatNpr(o.totalPaisa / 100, o.locale);
  const n = o.orderNo;
  const awaiting = o.status === "AWAITING_CONFIRMATION";
  const payable = o.status === "PENDING_PAYMENT" || o.status === "PLACED";

  if (o.locale === "ne") {
    const hello = `नमस्ते ${o.customerName}, ${BUSINESS.ne}बाट।`;
    const intro = o.replaced
      ? `तपाईंको अर्डर ${n} को नयाँ लिङ्क तल छ; पहिलेको लिङ्क अब चल्दैन।`
      : `तपाईंको अर्डर ${n} दर्ता भयो।`;
    const next = awaiting
      ? "ढुवानी र कुल रकम पुष्टि गरेपछि हामी खबर गर्नेछौं, अनि यही लिङ्कबाट भुक्तानी गर्न सक्नुहुन्छ।"
      : payable
        ? `तिर्नुपर्ने कुल रकम: ${total}। लिङ्क खोलेर QR बाट भुक्तानी गर्नुहोस्, भुक्तानी टिप्पणीमा ${n} लेख्नुहोस् र ट्रान्ज्याक्सन आईडी त्यहीँ पठाउनुहोस्।`
        : "अर्डरको अवस्था र बिल यही लिङ्कमा हेर्न सक्नुहुन्छ।";
    return `${hello} ${intro} ${next}\n${link}\nयो लिङ्क राख्नुहोस्: भुक्तानी प्राप्त भएपछि तपाईंको बिल यहीँ हुनेछ।`;
  }

  const hello = `Namaste ${o.customerName}, this is ${BUSINESS.en}.`;
  const intro = o.replaced ? `Here is a new link to your order ${n}; the old link no longer works.` : `Your order ${n} is saved.`;
  const next = awaiting
    ? "We will confirm the freight and the total, then you can pay from this link."
    : payable
      ? `Total to pay: ${total}. Open the link to pay by QR, write ${n} in the payment remarks, and send us the transaction ID there.`
      : "You can see the order's status and your invoice on this page.";
  return `${hello} ${intro} ${next}\n${link}\nPlease keep this link: your invoice will be there once we receive the payment.`;
}

/** wa.me link with the message filled in; `digits` is the buyer's number in international form. */
export const buyerMessageHref = (digits: string, text: string) => `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
