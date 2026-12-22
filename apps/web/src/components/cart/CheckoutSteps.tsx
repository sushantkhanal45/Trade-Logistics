import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Cart → Details → Pay → Confirm (PRD sitemap). `current` is 0-based; earlier steps show a tick.
 * Purely informative: the steps are not links, because each depends on the one before.
 */
export function CheckoutSteps({ steps, current, label }: { steps: string[]; current: number; label: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex items-center gap-2 sm:gap-3">
        {steps.map((step, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={step} aria-current={active ? "step" : undefined} className="flex items-center gap-2 sm:gap-3">
              {i > 0 && <span aria-hidden className={cn("h-px w-4 sm:w-8", done || active ? "bg-primary" : "bg-border")} />}
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold",
                    done && "bg-primary text-on-primary",
                    active && "bg-primary text-on-primary ring-4 ring-primary/15",
                    !done && !active && "border border-border bg-card text-muted-foreground",
                  )}
                >
                  {done ? <Check aria-hidden className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span
                  className={cn(
                    "text-sm",
                    active ? "font-semibold text-foreground" : "text-muted-foreground",
                    // Phones: only the current step's name, to keep the bar on one line.
                    !active && "hidden sm:inline",
                  )}
                >
                  {step}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
