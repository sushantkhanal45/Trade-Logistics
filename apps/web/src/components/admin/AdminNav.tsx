"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, MessagesSquare, Package, ShoppingBag, type LucideIcon } from "lucide-react";
import { SidebarLabel, railItem } from "@/components/admin/SidebarLabel";
import { cn } from "@/lib/utils";
import { useAdminAlerts } from "@/store/admin-alerts";

/**
 * Main sections. On phones they sit in one row of equal columns, icon over a short
 * label, so keep this list to five; anything else (settings, account) goes in the header.
 */
const items: { href: string; label: string; short?: string; icon: LucideIcon; also?: string[] }[] = [
  // Work that comes in from customers first, then the catalogue.
  { href: "/admin", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/enquiries", label: "Enquiries", icon: MessagesSquare },
  // Categories sit under Products (CatalogTabs) to keep five items on phones.
  { href: "/admin/products", label: "Products", icon: Package, also: ["/admin/categories"] },
];

/**
 * Highlights the current section, and counts the orders in "Needs action" (from AdminAlerts).
 * Reads the URL, so render it inside <Suspense>.
 */
export function AdminNav() {
  const needsAction = useAdminAlerts((s) => s.needsAction);
  return <AdminNavLinks pathname={usePathname()} badges={{ "/admin/orders": needsAction ?? 0 }} />;
}

/** Same links with no highlight or counts: the prerendered fallback for AdminNav. */
export function AdminNavLinks({
  pathname,
  badges = {},
}: {
  pathname: string | null;
  /** Count shown on a section, by its href. */
  badges?: Partial<Record<string, number>>;
}) {
  return (
    <nav aria-label="Admin" className="grid auto-cols-fr grid-flow-col gap-1 md:flex md:flex-col">
      {items.map(({ href, label, short, icon: Icon, also = [] }) => {
        const active =
          pathname !== null && (href === "/admin" ? pathname === href : [href, ...also].some((p) => pathname.startsWith(p)));
        const count = badges[href] ?? 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-md px-1 text-xs font-medium whitespace-nowrap transition-colors",
              "md:h-11 md:min-h-0 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-base",
              "focus-visible:outline-2 focus-visible:outline-ring",
              railItem,
              active ? "bg-muted text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.5} />
            {short && <span className="md:hidden">{short}</span>}
            <SidebarLabel className={short ? "hidden md:inline" : undefined}>{label}</SidebarLabel>
            {count > 0 && (
              <>
                {/* Phones and the icon rail: on the icon's shoulder. Open sidebar: at the end of the row. */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-1.5 left-1/2 ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full",
                    "bg-accent px-1.5 text-xs leading-none font-semibold text-on-accent tabular-nums",
                    "md:static md:ml-auto sidebar-collapsed:absolute sidebar-collapsed:top-0.5 sidebar-collapsed:ml-1.5",
                  )}
                >
                  {count > 99 ? "99+" : count}
                </span>
                <span className="sr-only">({count === 1 ? "1 needs" : `${count} need`} action)</span>
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
