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
        <p className={cn("font-semibold text-primary", large ? "text-2xl" : "text-sm sm:text-[15px]")}>{labels.askForPrice}</p>
        <p className={cn("text-muted-foreground", large ? "text-sm" : "text-xs sm:text-sm")}>
          {labels.per} {unit}
        </p>
      </div>
    );
  }
  return (
    <div>
      <p className={cn("font-medium text-muted-foreground", large ? "text-xs" : "text-[11px] sm:text-xs")}>{labels.estimated}</p>
      <p className={cn("flex flex-wrap items-baseline", large ? "gap-x-1.5" : "gap-x-1 sm:gap-x-1.5")}>
        <span className={cn("font-bold tabular-nums tracking-tight", large ? "text-4xl" : "text-base sm:text-lg")}>
          {formatNpr(price, locale)}
        </span>
        <span className={cn("text-muted-foreground", large ? "text-base" : "text-xs sm:text-sm")}>
          / {unit}
        </span>
      </p>
    </div>
  );
}
