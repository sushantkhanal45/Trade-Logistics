import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "products", href: "/admin/products", label: "Products" },
  { key: "prices", href: "/admin/products/prices", label: "Prices" },
  { key: "categories", href: "/admin/categories", label: "Categories" },
] as const;

/**
 * Products, the quick price table and categories are one section of the admin (one entry in the main menu,
 * which has room for five on phones); these tabs switch between them.
 */
export function CatalogTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Catalogue" className="mt-4 flex gap-1 border-b border-border">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
            t.key === current ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
