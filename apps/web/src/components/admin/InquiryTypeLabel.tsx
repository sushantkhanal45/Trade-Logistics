import { ArrowLeftRight, MessageSquare, ShoppingBag } from "lucide-react";
import { INQUIRY_TYPE_LABELS, type InquiryType } from "@/lib/admin/inquiries";

/** What the visitor said the enquiry is about. */
export function InquiryTypeLabel({ type }: { type: InquiryType }) {
  const Icon = type === "TRADE" ? ArrowLeftRight : type === "BUYING" ? ShoppingBag : MessageSquare;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
      <Icon aria-hidden className="size-3.5" strokeWidth={2} />
      {INQUIRY_TYPE_LABELS[type]}
    </span>
  );
}
