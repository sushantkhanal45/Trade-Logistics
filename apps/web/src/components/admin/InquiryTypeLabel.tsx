import { ArrowLeftRight, MessageSquare } from "lucide-react";
import type { InquiryType } from "@/lib/admin/inquiries";

/** Which public form an inquiry came from. */
export function InquiryTypeLabel({ type }: { type: InquiryType }) {
  const Icon = type === "TRADE" ? ArrowLeftRight : MessageSquare;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
      <Icon aria-hidden className="size-3.5" strokeWidth={2} />
      {type === "TRADE" ? "Import & export" : "Contact form"}
    </span>
  );
}
