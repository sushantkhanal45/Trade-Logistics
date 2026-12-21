import { Check } from "lucide-react";
import type { LeadStatus } from "@/models/enums";

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  HANDLED: "Handled",
};

/** Text plus a distinct mark per status, so colour is never the only signal. */
export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  switch (status) {
    case "NEW":
      return (
        <span className="inline-flex items-center gap-1.5 font-semibold text-accent-hover">
          <span aria-hidden className="size-2 rounded-full bg-accent" />
          {LEAD_STATUS_LABELS.NEW}
        </span>
      );
    case "IN_PROGRESS":
      return (
        <span className="inline-flex items-center gap-1.5 font-medium text-primary">
          <span aria-hidden className="size-2 rounded-full border-2 border-primary" />
          {LEAD_STATUS_LABELS.IN_PROGRESS}
        </span>
      );
    case "HANDLED":
      return (
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <Check aria-hidden className="size-3.5" strokeWidth={2.5} />
          {LEAD_STATUS_LABELS.HANDLED}
        </span>
      );
  }
}
