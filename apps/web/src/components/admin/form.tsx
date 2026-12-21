import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Shared admin form pieces. Labels are always visible and errors sit under the field
// (design-system "Forms"); the error is linked with aria-describedby for screen readers.

export const inputClass =
  "h-11 w-full rounded-md border border-border bg-card px-3 text-base outline-none transition-colors " +
  "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 " +
  "aria-invalid:border-destructive";

/** For inputs the current user may see but not change. (Not a :read-only variant: selects always match it.) */
export const lockedInputClass = "bg-muted text-muted-foreground";

export const textareaClass = cn(inputClass, "h-auto min-h-28 py-2 leading-relaxed");

export function Field({
  label,
  htmlFor,
  error,
  hint,
  optional,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/** Props that wire an input to its Field's error message. */
export const errorProps = (id: string, error?: string) =>
  error ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` } : {};

export const buttonClass = {
  primary:
    "inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 font-semibold text-on-primary " +
    "transition-colors hover:bg-primary-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  outline:
    "inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-5 font-semibold " +
    "transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  ghost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-md px-3 font-medium text-muted-foreground " +
    "transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring",
};
