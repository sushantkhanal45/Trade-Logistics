"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { Info, TriangleAlert } from "lucide-react";
import { buttonClass } from "./form";
import { cn } from "@/lib/utils";

/**
 * Asks before something that can't be taken back: a native modal <dialog>, centred over a
 * dimmed page. The page behind can't be clicked or tabbed to while it is open.
 *
 * - Focus starts on the cancel button, so a stray Enter keeps things as they are,
 *   or on `initialFocus` when the dialog asks for something, such as a password in `fields`.
 *   Enter in a field confirms.
 * - Escape or the cancel button closes it; a click outside doesn't (it is an alertdialog).
 * - While `pending`, neither works: the action has started and its result shows here.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  fields,
  initialFocus,
  confirmLabel,
  pendingLabel = "Working…",
  cancelLabel = "Cancel",
  tone = "danger",
  pending = false,
  error,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children?: ReactNode;
  /** Inputs shown under the text, e.g. a password; not part of the dialog's description. */
  fields?: ReactNode;
  initialFocus?: RefObject<HTMLElement | null>;
  confirmLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  pending?: boolean;
  error?: string | null;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      (initialFocus?.current ?? cancelRef.current)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocus]);

  const Icon = tone === "danger" ? TriangleAlert : Info;

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={children ? `${id}-text` : undefined}
      // Escape: blocked while the action runs, otherwise the native close below tells the parent.
      onCancel={(e) => {
        if (pending) e.preventDefault();
      }}
      onClose={() => {
        if (open) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-border bg-card p-0 text-foreground shadow-(--shadow-float)",
        "backdrop:bg-foreground/45",
        "transition-[opacity,scale] duration-200 ease-out starting:open:scale-95 starting:open:opacity-0 motion-reduce:transition-none",
      )}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!pending) onConfirm();
        }}
        className="p-5 sm:p-6"
      >
        <div className="flex gap-4">
          <span
            aria-hidden
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-full",
              tone === "danger" ? "bg-destructive/10 text-destructive" : "bg-primary-soft text-primary",
            )}
          >
            <Icon className="size-5" strokeWidth={2} />
          </span>
          <div className="min-w-0 pt-1.5">
            <h2 id={`${id}-title`} className="text-lg leading-snug font-semibold">
              {title}
            </h2>
            {children && (
              <div id={`${id}-text`} className="mt-2 text-sm text-muted-foreground">
                {children}
              </div>
            )}
          </div>
        </div>
        {fields && <div className="mt-5">{fields}</div>}
        {error && (
          <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button ref={cancelRef} type="button" disabled={pending} onClick={onClose} className={buttonClass.outline}>
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={pending}
            className={cn(buttonClass.primary, tone === "danger" && "bg-destructive hover:bg-destructive/90")}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
