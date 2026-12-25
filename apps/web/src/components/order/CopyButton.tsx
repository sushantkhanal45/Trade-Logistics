"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/** Copies a value (order number, account number) so the buyer can paste it into their payment app. */
export function CopyButton({
  value,
  labels,
  className,
}: {
  value: string;
  labels: { copy: string; copied: string; failed: string };
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      data-fab-avoid
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Clipboard blocked (e.g. insecure context): the value is still on screen to select by hand.
          toast.error(labels.failed);
        }
      }}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium transition-colors duration-200 hover:border-primary hover:text-primary",
        className,
      )}
    >
      {copied ? <Check aria-hidden className="size-3.5 text-primary" strokeWidth={2.5} /> : <Copy aria-hidden className="size-3.5" strokeWidth={2} />}
      <span aria-live="polite">{copied ? labels.copied : labels.copy}</span>
    </button>
  );
}
