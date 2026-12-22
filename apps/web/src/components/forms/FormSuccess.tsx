"use client";

import { useEffect, useRef } from "react";
import { CircleCheck } from "lucide-react";

/**
 * Confirmation that replaces a submitted form. Takes focus on mount so it scrolls into view
 * and screen readers announce it, since the submit button the user pressed is gone.
 */
export function FormSuccess({
  title,
  refLabel,
  refNo,
  next,
  children,
}: {
  title: string;
  refLabel: string;
  refNo: string;
  next: string;
  /** Action buttons. */
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="status"
      className="scroll-mt-24 overflow-hidden rounded-xl border border-border bg-card outline-none"
    >
      <div className="border-b border-border bg-primary/5 p-6 md:p-8">
        <span className="grid size-12 place-items-center rounded-full bg-primary text-on-primary">
          <CircleCheck aria-hidden className="size-6" strokeWidth={2} />
        </span>
        <h2 className="mt-5 text-2xl md:text-3xl">{title}</h2>
      </div>
      <div className="p-6 md:p-8">
        <p className="text-sm text-muted-foreground">{refLabel}</p>
        <p className="mt-2 inline-block rounded-md border border-dashed border-primary/40 bg-muted px-4 py-2 font-mono text-2xl font-semibold tracking-wide">
          {refNo}
        </p>
        <p className="mt-5 max-w-prose text-muted-foreground">{next}</p>
        <div className="mt-7 flex flex-wrap gap-3">{children}</div>
      </div>
    </div>
  );
}

export function SecondaryButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-12 items-center rounded-md border border-border bg-card px-5 font-semibold transition-colors duration-200 hover:border-primary hover:text-primary"
    >
      {children}
    </button>
  );
}
