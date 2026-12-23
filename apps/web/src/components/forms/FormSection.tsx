import { cn } from "@/lib/utils";

/**
 * A numbered card for one step of a form (checkout, quote, trade inquiry).
 * The legend floats so it sits inside the card, not on its border.
 */
export function FormSection({
  number,
  title,
  description,
  className,
  children,
}: {
  number: number;
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="min-w-0 rounded-2xl border border-border bg-card p-5 md:p-7">
      <legend className="float-left mb-5 flex w-full items-center gap-3 text-lg font-semibold">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-on-primary">
          {number}
        </span>
        {title}
      </legend>
      {description && <p className="clear-both -mt-2 mb-5 text-sm text-muted-foreground">{description}</p>}
      <div className={cn("clear-both", className)}>{children}</div>
    </fieldset>
  );
}

/** "Fields marked * are required", shown once at the top of a form. */
export function RequiredNote({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
