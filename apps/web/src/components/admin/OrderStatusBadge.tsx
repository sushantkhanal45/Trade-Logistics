import { Check, X } from "lucide-react";
import { ORDER_STATUS_LABELS, TAB_STATUSES, type OrderStatus } from "@/lib/admin/order-workflow";

/** Text plus a mark per stage, so colour is never the only signal. */
export function OrderStatusBadge({ status, overdue }: { status: OrderStatus; overdue?: boolean }) {
  const label = ORDER_STATUS_LABELS[status];
  if (TAB_STATUSES.ACTION.includes(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 font-semibold text-accent-hover">
        <span aria-hidden className="size-2 rounded-full bg-accent" />
        {label}
      </span>
    );
  }
  if (TAB_STATUSES.UNPAID.includes(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span aria-hidden className="size-2 rounded-full border-2 border-muted-foreground" />
        {label}
        {overdue && <span className="font-medium text-destructive">· overdue</span>}
      </span>
    );
  }
  if (TAB_STATUSES.FULFIL.includes(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-primary">
        <span aria-hidden className="size-2 rounded-full bg-primary" />
        {label}
      </span>
    );
  }
  return status === "COMPLETED" ? (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
      {label}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <X aria-hidden className="size-3.5" strokeWidth={2.5} />
      {label}
    </span>
  );
}
