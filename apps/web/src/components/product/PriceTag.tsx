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
  if (price === null) {
    return <p className="text-sm font-medium text-muted-foreground">{labels.askForPrice}</p>;
  }
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{labels.estimated}</p>
      <p className={cn("font-semibold", size === "lg" ? "text-3xl" : "text-lg")}>
        {formatNpr(price, locale)}
        <span className="ml-1 text-sm font-normal text-muted-foreground">
          {labels.per} {unit}
        </span>
      </p>
    </div>
  );
}
