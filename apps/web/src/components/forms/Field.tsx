import { useId } from "react";
import { HONEYPOT_FIELD } from "@/lib/validation/common";
import { cn } from "@/lib/utils";

export type FieldControlProps = {
  id: string;
  name?: string;
  className: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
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
        {optional && <span className="ml-1 font-normal text-muted-foreground">({optional})</span>}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": describedBy,
        className: cn(
          "h-11 w-full rounded-md border bg-card px-3 outline-none transition-colors focus:border-primary",
          error ? "border-destructive" : "border-border",
        ),
      })}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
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
    <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      {children}
    </p>
  );
}

export function SubmitButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-12 w-full rounded-md bg-primary px-8 font-semibold text-on-primary transition-colors duration-200 hover:bg-primary-hover disabled:opacity-60 sm:w-auto"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
