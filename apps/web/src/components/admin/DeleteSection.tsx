"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { buttonClass } from "./form";
import { cn } from "@/lib/utils";

type DeleteState = { status: "idle" } | { status: "error"; message: string };

/**
 * A delete block with a second step to confirm. On success the action redirects, so
 * only errors come back here. With `blocked`, the reason is shown and there is no button.
 */
export function DeleteSection({
  title,
  description,
  button,
  confirm = "Yes, delete it",
  blocked,
  action,
  className,
}: {
  title: string;
  description: ReactNode;
  button: string;
  confirm?: string;
  blocked?: ReactNode;
  action: () => Promise<DeleteState>;
  className?: string;
}) {
  const [state, dispatch, pending] = useActionState(() => action(), { status: "idle" });
  const [confirming, setConfirming] = useState(false);

  return (
    <section className={cn("rounded-lg border border-border bg-card p-5", className)}>
      <h2 className="font-semibold">{title}</h2>
      {blocked ? (
        <p className="mt-2 text-sm text-muted-foreground">{blocked}</p>
      ) : (
        <>
          <div className="mt-2 text-sm text-muted-foreground">{description}</div>
          {state.status === "error" && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {state.message}
            </p>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {confirming ? (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => startTransition(() => dispatch())}
                  className={cn(buttonClass.primary, "bg-destructive hover:bg-destructive/90")}
                >
                  {pending ? "Deleting…" : confirm}
                </button>
                <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={buttonClass.outline}>
                  Keep it
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className={cn(buttonClass.outline, "text-destructive")}>
                {button}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
