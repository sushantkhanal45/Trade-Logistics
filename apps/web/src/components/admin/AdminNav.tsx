"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, LayoutDashboard, Package, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** `short` is used in the phone top bar, where three full labels do not fit on one line. */
const items: { href: string; label: string; short?: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/quotes", label: "Quote requests", short: "Quotes", icon: Inbox },
];

/** Highlights the current section. Reads the URL, so render it inside <Suspense>. */
export function AdminNav() {
  return <AdminNavLinks pathname={usePathname()} />;
}

/** Same links with no highlight: the prerendered fallback for AdminNav. */
export function AdminNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Admin" className="flex gap-1 md:flex-col">
      {items.map(({ href, label, short, icon: Icon }) => {
        const active = pathname !== null && (href === "/admin" ? pathname === href : pathname.startsWith(href));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-md px-3 font-medium whitespace-nowrap transition-colors",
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
