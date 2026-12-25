"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { LeadStatusState } from "@/actions/admin/leads";
import { LEAD_STATUSES, type LeadStatus } from "@/models/enums";
import { buttonClass, textareaClass } from "@/components/admin/form";
import { LEAD_STATUS_LABELS } from "@/models/enums";
import { withSavedToast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const HINTS: Record<LeadStatus, string> = {
  NEW: "Nobody has replied yet",
  IN_PROGRESS: "Someone is following it up",
  HANDLED: "Answered, ordered or closed",
};

/**
 * Status change plus an optional note for colleagues. Submitted through a transition
 * rather than the form's action, so a failed save keeps what was typed.
 */
export function LeadStatusForm({
  action,
  current,
}: {
  action: (prev: LeadStatusState, formData: FormData) => Promise<LeadStatusState>;
  current: LeadStatus;
}) {
  const id = useId();
  const [state, dispatch, pending] = useActionState(withSavedToast(action, "Enquiry updated"), { status: "idle" });
  const [to, setTo] = useState<LeadStatus>(current);
  const [note, setNote] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);

  // After a save (or a colleague's change) the page re-renders with the new status:
  // follow it, and clear the note once it is stored. Adjusted during render, not in an effect.
  const [shownCurrent, setShownCurrent] = useState(current);
  if (current !== shownCurrent) {
    setShownCurrent(current);
    setTo(current);
  }
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state.status === "saved") setNote("");
  }

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") errorRef.current?.focus();
  }, [state]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  }

  const failed = state.status === "invalid" || state.status === "error";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <input type="hidden" name="from" value={current} />

      <fieldset>
        <legend className="text-sm font-medium">Status</legend>
        <div className="mt-2 flex flex-col gap-2">
          {LEAD_STATUSES.map((s) => (
            <label
              key={s}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors",
                "has-focus-visible:outline-2 has-focus-visible:outline-ring",
                to === s ? "border-primary bg-primary/5" : "border-border hover:bg-muted",
              )}
            >
              <input
                type="radio"
                name="to"
                value={s}
                checked={to === s}
                onChange={() => setTo(s)}
                className="mt-1 size-4 accent-primary outline-none"
              />
              <span>
                <span className="block font-medium">
                  {LEAD_STATUS_LABELS[s]}
                  {s === current && <span className="font-normal text-muted-foreground"> (current)</span>}
                </span>
                <span className="block text-sm text-muted-foreground">{HINTS[s]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-note`} className="text-sm font-medium">
          Note for the team <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id={`${id}-note`}
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="e.g. Called, sent prices on WhatsApp"
          className={cn(textareaClass, "min-h-20")}
        />
      </div>

      {failed && (
        <p ref={errorRef} tabIndex={-1} role="alert" className="text-sm text-destructive outline-none">
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass.primary}>
          {pending ? "Saving…" : "Save"}
        </button>
        <p className="text-sm text-muted-foreground">
          {state.status === "saved" && !pending && "Saved."}
        </p>
      </div>
    </form>
  );
}
