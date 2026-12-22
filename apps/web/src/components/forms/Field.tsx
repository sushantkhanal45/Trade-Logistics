import { useId } from "react";
import { AlertCircle } from "lucide-react";
import { HONEYPOT_FIELD } from "@/lib/validation/common";
import { cn } from "@/lib/utils";

export type FieldControlProps = {
  id: string;
  name?: string;
  className: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  "aria-required"?: boolean;
};

/** Label, control, hint and error wired together for screen readers. */
export function Field({
  label,
  name,
  hint,
  error,
  optional,
  className,
  children,
}: {
  label: string;
  name?: string;
  hint?: string;
  error?: string;
  /** Translated "optional" marker; omit for required fields. */
  optional?: string;
  className?: string;
  children: (props: FieldControlProps) => React.ReactNode;
}) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {optional ? (
          <span className="ml-1 font-normal text-muted-foreground">({optional})</span>
        ) : (
          // Required: the asterisk is visual; screen readers get aria-required on the control.
          <span aria-hidden className="ml-0.5 text-destructive">
            *
          </span>
        )}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
        "aria-required": optional ? undefined : true,
        className: cn(
          "h-12 w-full rounded-md border bg-card px-3.5 text-base outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground/80 focus:border-primary focus:ring-3 focus:ring-primary/15",
          error ? "border-destructive focus:border-destructive focus:ring-destructive/15" : "border-border hover:border-foreground/25",
        ),
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-destructive">
          <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
          {error}
        </p>
      )}
    </div>
  );
}

/** Off-screen and skipped by keyboard and screen readers; only bots fill it. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
      <label>
        Website
        <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
      <span>{children}</span>
    </p>
  );
}

/** `accent` (amber) is only for Place Order, per the design system; every other form is `primary`. */
export function SubmitButton({
  pending,
  label,
  pendingLabel,
  tone = "primary",
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  tone?: "primary" | "accent";
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={cn(
        "inline-flex h-12 w-full items-center justify-center gap-2 rounded-md px-8 font-semibold transition-colors duration-200 disabled:cursor-wait disabled:opacity-70 sm:w-auto",
        tone === "accent" ? "bg-accent text-on-accent hover:bg-accent-hover" : "bg-primary text-on-primary hover:bg-primary-hover",
      )}
    >
      {pending && (
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
      )}
      {pending ? pendingLabel : label}
    </button>
  );
}
