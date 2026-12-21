import {
  Cable,
  Cog,
  Flame,
  HardHat,
  NotebookPen,
  Package,
  Shirt,
  ShoppingBasket,
  Sprout,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  grocery: ShoppingBasket,
  "fruits-vegetables": Sprout,
  construction: HardHat,
  electrical: Cable,
  textiles: Shirt,
  stationery: NotebookPen,
  machinery: Cog,
  "fuel-coal": Flame,
};

export function CategoryIcon({ slug, ...props }: { slug: string } & LucideProps) {
  const Icon = icons[slug] ?? Package;
  return <Icon aria-hidden strokeWidth={1.5} {...props} />;
}
