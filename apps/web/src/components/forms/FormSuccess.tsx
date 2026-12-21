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
      className="scroll-mt-24 rounded-lg border border-border bg-card p-6 outline-none md:p-8"
    >
      <CircleCheck aria-hidden className="size-8 text-primary" strokeWidth={1.5} />
      <h2 className="mt-4 text-2xl font-semibold">{title}</h2>
      <p className="mt-3 text-muted-foreground">{refLabel}</p>
      <p className="mt-1 font-mono text-2xl font-semibold tracking-wide">{refNo}</p>
      <p className="mt-4 text-muted-foreground">{next}</p>
      <div className="mt-6 flex flex-wrap gap-3">{children}</div>
    </div>
  );
}

export function SecondaryButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-11 items-center rounded-md border border-border px-5 font-semibold hover:bg-muted"
    >
      {children}
    </button>
  );
}
