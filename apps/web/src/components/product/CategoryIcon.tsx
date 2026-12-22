import {
  Apple,
  Armchair,
  BrickWall,
  Cable,
  Car,
  Cog,
  Flame,
  Footprints,
  HardHat,
  Lightbulb,
  Milk,
  NotebookPen,
  Package,
  Pill,
  Shirt,
  ShoppingBasket,
  Sprout,
  Wheat,
  Wrench,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import type { CategoryIconName } from "@/models/enums";

/** Each icon with the kind of goods it suggests (the admin picker shows the label). */
export const CATEGORY_ICON_SET: Record<CategoryIconName, { icon: LucideIcon; label: string }> = {
  basket: { icon: ShoppingBasket, label: "Groceries" },
  wheat: { icon: Wheat, label: "Grains" },
  sprout: { icon: Sprout, label: "Fresh produce" },
  apple: { icon: Apple, label: "Fruit" },
  milk: { icon: Milk, label: "Dairy" },
  "hard-hat": { icon: HardHat, label: "Construction" },
  brick: { icon: BrickWall, label: "Building materials" },
  cable: { icon: Cable, label: "Electrical" },
  lightbulb: { icon: Lightbulb, label: "Lighting" },
  shirt: { icon: Shirt, label: "Clothing" },
  footprints: { icon: Footprints, label: "Footwear" },
  notebook: { icon: NotebookPen, label: "Stationery" },
  cog: { icon: Cog, label: "Machinery" },
  wrench: { icon: Wrench, label: "Tools" },
  flame: { icon: Flame, label: "Fuel" },
  pill: { icon: Pill, label: "Health" },
  armchair: { icon: Armchair, label: "Furniture" },
  car: { icon: Car, label: "Vehicles and parts" },
  package: { icon: Package, label: "General" },
};

/** A category's icon. Unknown or missing names (older data) fall back to a parcel. */
export function CategoryIcon({ name, ...props }: { name: string | null | undefined } & Omit<LucideProps, "name">) {
  const Icon = (name && CATEGORY_ICON_SET[name as CategoryIconName]?.icon) || Package;
  return <Icon aria-hidden strokeWidth={1.5} {...props} />;
}
