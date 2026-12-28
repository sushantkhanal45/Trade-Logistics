"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { buttonClass } from "./form";
import { cn } from "@/lib/utils";

type DeleteState = { status: "idle" } | { status: "error"; message: string };

/**
 * A delete block: the button opens a dialog that asks first. On success the action
 * redirects (and the next page shows a toast), so only errors come back, shown in the
 * dialog. With `blocked`, the reason is shown and there is no button.
 */
export function DeleteSection({
  title,
  description,
  button,
  question,
  warning = "This can't be undone.",
  confirm = "Yes, delete it",
  pendingLabel = "Deleting…",
  blocked,
  action,
  className,
}: {
  title: string;
  description: ReactNode;
  button: string;
  /** The dialog's heading. Name the item, e.g. “Delete “Basmati rice”?”. */
  question: string;
  /** The dialog's text: what goes with it, and what to do elsewhere. */
  warning?: ReactNode;
  confirm?: string;
  pendingLabel?: string;
  blocked?: ReactNode;
  action: () => Promise<DeleteState>;
  className?: string;
}) {
  const [state, dispatch, pending] = useActionState(() => action(), { status: "idle" });
  // The result as it was when the dialog opened: an error from an earlier try isn't shown again.
  const [openedWith, setOpenedWith] = useState<DeleteState | null>(null);
  const open = openedWith !== null;
  const error = open && state !== openedWith && state.status === "error" ? state.message : null;

  return (
    <section className={cn("rounded-lg border border-border bg-card p-5", className)}>
      <h2 className="font-semibold">{title}</h2>
      {blocked ? (
        <p className="mt-2 text-sm text-muted-foreground">{blocked}</p>
      ) : (
        <>
          <div className="mt-2 text-sm text-muted-foreground">{description}</div>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setOpenedWith(state)}
            className={cn(buttonClass.outline, "mt-4 w-full text-destructive sm:w-auto")}
          >
            {button}
          </button>
          <ConfirmDialog
            open={open}
            onClose={() => setOpenedWith(null)}
            onConfirm={() => startTransition(() => dispatch())}
            title={question}
            confirmLabel={confirm}
            pendingLabel={pendingLabel}
            cancelLabel="Keep it"
            pending={pending}
            error={error}
          >
            {warning}
          </ConfirmDialog>
        </>
      )}
    </section>
  );
}
