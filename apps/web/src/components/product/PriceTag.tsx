import type { Locale } from "@/i18n/config";
import { formatNpr } from "@/lib/format";
import { cn } from "@/lib/utils";

/** PRD FR-01: price labelled "Estimated", or "Ask for price" when none is set. */
export function PriceTag({
  price,
  unit,
  locale,
  labels,
  size = "md",
}: {
  price: number | null;
  unit: string;
  locale: Locale;
  labels: { estimated: string; askForPrice: string; per: string };
  size?: "md" | "lg";
}) {
  const large = size === "lg";

  if (price === null) {
    return (
      <div>
        <p className={cn("font-semibold text-primary", large ? "text-2xl" : "text-[15px]")}>{labels.askForPrice}</p>
        <p className="text-sm text-muted-foreground">
          {labels.per} {unit}
        </p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{labels.estimated}</p>
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={cn("font-bold tabular-nums tracking-tight", large ? "text-4xl" : "text-lg")}>
          {formatNpr(price, locale)}
        </span>
        <span className={cn("text-muted-foreground", large ? "text-base" : "text-sm")}>
          / {unit}
        </span>
      </p>
    </div>
  );
}
