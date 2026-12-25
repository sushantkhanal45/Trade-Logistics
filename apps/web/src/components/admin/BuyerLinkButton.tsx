"use client";

import { useActionState, useState } from "react";
import { Link2, MessageCircle } from "lucide-react";
import type { BuyerLinkState } from "@/actions/admin/new-order";
import { buttonClass, inputClass } from "@/components/admin/form";
import { CopyButton } from "@/components/order/CopyButton";
import { cn } from "@/lib/utils";

/**
 * Makes a new private link to the buyer's order page. Only a hash of the link is stored,
 * so a lost link can't be shown again: this replaces it, and the old one stops working.
 */
export function BuyerLinkButton({ action }: { action: () => Promise<BuyerLinkState> }) {
  const [state, run, pending] = useActionState<BuyerLinkState>(() => action(), { status: "idle" });
  const [asking, setAsking] = useState(false);

  if (state.status === "issued") {
    return (
      <div className="flex flex-col gap-3">
        <label htmlFor="new-buyer-link" className="text-sm font-medium">
          New link for the buyer
        </label>
        <input id="new-buyer-link" readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} className={cn(inputClass, "font-mono text-sm")} />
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

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={cn(buttonClass.outline, "w-full")}>
        <Link2 aria-hidden className="size-4" strokeWidth={1.75} />
        New link for the buyer
      </button>
    );
  }

  return (
    <form action={run} className="flex flex-col gap-3 rounded-md border border-border p-3">
      <p className="text-sm">
        Use this when the buyer lost their link or never got it. Their current link will stop working.
      </p>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Making…" : "Make new link"}
        </button>
        <button type="button" onClick={() => setAsking(false)} className={buttonClass.ghost}>
          Keep the current link
        </button>
      </div>
    </form>
  );
}
