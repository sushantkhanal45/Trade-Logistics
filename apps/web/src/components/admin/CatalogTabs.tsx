import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "products", href: "/admin/products", label: "Products" },
  { key: "drafts", href: "/admin/products?status=DRAFT", label: "Drafts" },
  { key: "prices", href: "/admin/products/prices", label: "Prices" },
  { key: "categories", href: "/admin/categories", label: "Categories" },
] as const;

/**
 * Products, drafts, the quick price table and categories are one section of the admin (one entry in the
 * main menu, which has room for five on phones); these tabs switch between them. Drafts are products
 * saved with the Draft status, hidden from the website until published.
 */
export function CatalogTabs({ current, draftCount }: { current: (typeof TABS)[number]["key"]; draftCount?: number }) {
  return (
    <nav aria-label="Catalogue" className="mt-4 flex gap-0.5 border-b border-border sm:gap-1">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex h-11 shrink-0 items-center border-b-2 px-2.5 sm:px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
            t.key === current ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.label}
          {t.key === "drafts" && draftCount ? (
            <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-semibold tabular-nums">
              {draftCount}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
