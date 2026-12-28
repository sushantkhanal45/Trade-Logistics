"use client";

import { startTransition, useActionState, useState } from "react";
import { Link2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import type { BuyerLinkState } from "@/actions/admin/new-order";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { buttonClass, inputClass } from "@/components/admin/form";
import { CopyButton } from "@/components/order/CopyButton";
import { cn } from "@/lib/utils";

/**
 * Makes a new private link to the buyer's order page. Only a hash of the link is stored,
 * so a lost link can't be shown again: this replaces it, and the old one stops working.
 * A dialog asks first, since the buyer's current link stops working.
 */
export function BuyerLinkButton({ action }: { action: () => Promise<BuyerLinkState> }) {
  const [state, run, pending] = useActionState<BuyerLinkState>(async () => {
    const next = await action();
    if (next.status === "issued") toast.success("New link ready. The old one no longer works.");
    return next;
  }, { status: "idle" });
  // The result as it was when the dialog opened: an error from an earlier try isn't shown again.
  const [openedWith, setOpenedWith] = useState<BuyerLinkState | null>(null);
  const open = openedWith !== null;
  const error = open && state !== openedWith && state.status === "error" ? state.message : null;

  if (state.status === "issued") {
    return (
      <div className="flex flex-col gap-3">
        <label htmlFor="new-buyer-link" className="text-sm font-medium">
          New link for the buyer
        </label>
        {/* Focused when it appears (the dialog has just closed), with the link selected to copy. */}
        <input id="new-buyer-link" readOnly autoFocus value={state.link} onFocus={(e) => e.currentTarget.select()} className={cn(inputClass, "font-mono text-sm")} />
        <div className="flex flex-wrap gap-2">
          <CopyButton value={state.link} labels={{ copy: "Copy link", copied: "Copied", failed: "Couldn't copy. Select the link and copy it by hand." }} />
          <a href={state.whatsappHref} target="_blank" rel="noopener noreferrer" className={buttonClass.primary}>
            <MessageCircle aria-hidden className="size-5" strokeWidth={1.75} />
            Send on WhatsApp
          </a>
        </div>
        <p className="text-sm text-muted-foreground">Shown only now. The buyer&apos;s old link no longer works.</p>
      </div>
    );
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpenedWith(state)} className={cn(buttonClass.outline, "w-full")}>
        <Link2 aria-hidden className="size-4" strokeWidth={1.75} />
        New link for the buyer
      </button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpenedWith(null)}
        onConfirm={() => startTransition(() => run())}
        title="Make a new link for the buyer?"
        confirmLabel="Make new link"
        pendingLabel="Making…"
        cancelLabel="Keep the current link"
        tone="primary"
        pending={pending}
        error={error}
      >
        Use this when the buyer lost their link or never got it. Their current link will stop working.
      </ConfirmDialog>
    </>
  );
}
