"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, LayoutDashboard, MessagesSquare, Package, ShoppingBag, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Main sections. On phones they sit in one row of equal columns, icon over a short
 * label, so keep this list to five; anything else (settings, account) goes in the header.
 */
const items: { href: string; label: string; short?: string; icon: LucideIcon; also?: string[] }[] = [
  // Work that comes in from customers first, then the catalogue.
  { href: "/admin", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/quotes", label: "Quote requests", short: "Quotes", icon: Inbox },
  { href: "/admin/enquiries", label: "Enquiries", icon: MessagesSquare },
  // Categories sit under Products (CatalogTabs) to keep five items on phones.
  { href: "/admin/products", label: "Products", icon: Package, also: ["/admin/categories"] },
];

/** Highlights the current section. Reads the URL, so render it inside <Suspense>. */
export function AdminNav() {
  return <AdminNavLinks pathname={usePathname()} />;
}

/** Same links with no highlight: the prerendered fallback for AdminNav. */
export function AdminNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="grid auto-cols-fr grid-flow-col gap-1 md:flex md:flex-col">
      {items.map(({ href, label, short, icon: Icon, also = [] }) => {
        const active =
          pathname !== null && (href === "/admin" ? pathname === href : [href, ...also].some((p) => pathname.startsWith(p)));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-md px-1 text-xs font-medium whitespace-nowrap transition-colors",
              "md:h-11 md:min-h-0 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base",
              "focus-visible:outline-2 focus-visible:outline-ring",
              active ? "bg-muted text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.5} />
            {short ? (
              <>
                <span className="md:hidden">{short}</span>
                <span className="hidden md:inline">{label}</span>
              </>
            ) : (
              label
            )}
          </Link>
        );
      })}
    </nav>
  );
}
