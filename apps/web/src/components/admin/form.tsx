import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Shared admin form pieces. Labels are always visible and errors sit under the field
// (design-system "Forms"); the error is linked with aria-describedby for screen readers.

export const inputClass =
  "h-11 w-full rounded-md border border-border bg-card px-3 text-base outline-none transition-colors " +
  "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 " +
  "aria-invalid:border-destructive";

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

/** A titled block of a long admin form. */
export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 sm:p-5 md:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** A checkbox with a bold label and a line explaining what ticking it does. */
export function Checkbox({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 size-5 shrink-0 accent-primary" />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}
