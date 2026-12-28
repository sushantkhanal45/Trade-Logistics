import Image from "next/image";
import { LOGO_SRC } from "@/components/layout/Logo";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink, LogOut, Search, Settings } from "lucide-react";
import { site } from "@/config/site";
import { logout } from "@/actions/admin/auth";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminAlerts, AlertsToggle } from "@/components/admin/AdminAlerts";
import { AdminNav, AdminNavLinks } from "@/components/admin/AdminNav";
import { AdminSidebar, SidebarToggle } from "@/components/admin/AdminSidebar";
import { SidebarLabel, railItem } from "@/components/admin/SidebarLabel";
import { AdminSearchBox, AdminSearchShortcut } from "@/components/admin/AdminSearch";
import { buttonClass } from "@/components/admin/form";
import { cn } from "@/lib/utils";

/**
 * Signed-in admin shell. The sidebar is static and prerendered; the account block and
 * the page read the session, so each sits behind its own Suspense boundary.
 * On desktop the sidebar can shrink to a rail of icons (SidebarToggle): the
 * `sidebar-collapsed:` classes below are its narrow layout.
 */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr] sidebar-collapsed:grid-cols-[4.5rem_1fr]">
      {/* Phones: a bar fixed to the top whose section row hides while scrolling down (AdminSidebar). */}
      <AdminSidebar className="pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col md:pointer-events-auto md:sticky md:inset-x-auto md:z-30 md:h-dvh md:gap-6 md:border-r md:border-border md:bg-card md:px-4 md:py-6 sidebar-collapsed:px-3">
        <div className="pointer-events-auto relative z-10 flex items-center justify-between border-b border-border bg-card px-5 py-2 md:static md:border-0 md:bg-transparent md:px-3 md:py-0 sidebar-collapsed:flex-col sidebar-collapsed:gap-3 sidebar-collapsed:px-0">
          <div className="flex items-center gap-2.5">
            <Image src={LOGO_SRC} alt="" width={256} height={256} preload className="size-10 shrink-0" />
            <div className="sidebar-collapsed:hidden">
              <p className="text-xs font-medium uppercase tracking-wider text-primary">Admin</p>
              <p className="font-semibold leading-tight">{site.shortName}</p>
            </div>
          </div>
          {/* Phones: settings and sign out sit in the top bar; the full account block is desktop-only. */}
          <div className="flex md:hidden">
            <Link href="/admin/search" aria-label="Search" className={cn(buttonClass.ghost, "w-11 px-0")}>
              <Search aria-hidden className="size-5" strokeWidth={1.5} />
            </Link>
            <Link href="/admin/settings" aria-label="Settings" className={cn(buttonClass.ghost, "w-11 px-0")}>
              <Settings aria-hidden className="size-5" strokeWidth={1.5} />
            </Link>
            <form action={logout}>
              <button type="submit" aria-label="Sign out" className={cn(buttonClass.ghost, "w-11 px-0")}>
                <LogOut aria-hidden className="size-5" strokeWidth={1.5} />
              </button>
            </form>
          </div>
          <SidebarToggle className="hidden md:inline-flex" />
        </div>
        <AdminSearchBox variant="sidebar" className="hidden px-1 md:block sidebar-collapsed:hidden" />
        {/* The icon rail has no room for the search box: a button to the search page instead. */}
        <Link href="/admin/search" className={cn(buttonClass.ghost, railItem, "hidden sidebar-collapsed:inline-flex")}>
          <Search aria-hidden className="size-5" strokeWidth={1.5} />
          <SidebarLabel className="sr-only">Search</SidebarLabel>
        </Link>
        <AdminSearchShortcut />
        {/* Phones: the section row, which slides up behind the top row. Desktop: no box of its own. */}
        <div className="pointer-events-auto border-b border-border bg-card px-2 pt-1 pb-2 shadow-sm transition-transform duration-200 ease-out group-data-[nav-hidden=true]/admin:-translate-y-full motion-reduce:transition-none md:contents">
          <Suspense fallback={<AdminNavLinks pathname={null} />}>
            <AdminNav />
          </Suspense>
          <Suspense fallback={null}>
            <AdminAlerts />
          </Suspense>
        </div>
        <div className="hidden flex-col gap-1 md:mt-auto md:flex">
          <AlertsToggle />
          <Link href="/admin/settings" className={cn(buttonClass.ghost, "justify-start", railItem)}>
            <Settings aria-hidden className="size-4" strokeWidth={1.5} />
            <SidebarLabel>Settings</SidebarLabel>
          </Link>
          <Link href="/en" target="_blank" className={cn(buttonClass.ghost, "justify-start", railItem)}>
            <ExternalLink aria-hidden className="size-4" strokeWidth={1.5} />
            <SidebarLabel>View website</SidebarLabel>
          </Link>
          <Suspense fallback={<div className="h-[88px]" />}>
            <Account />
          </Suspense>
        </div>
      </AdminSidebar>
      <main className="min-w-0 px-4 py-8 md:px-10 md:py-10">
        {/* loading.tsx puts each page behind its own boundary, so navigations stay instant. */}
        {children}
      </main>
    </div>
  );
}

async function Account() {
  const admin = await requireAdmin();
  return (
    <div className="border-t border-border pt-4">
      <div className="sidebar-collapsed:hidden">
        <p className="px-3 text-sm font-medium">{admin.name}</p>
        <p className="truncate px-3 text-sm text-muted-foreground">{admin.email}</p>
      </div>
      <form action={logout} className="mt-2">
        <button type="submit" className={cn(buttonClass.ghost, "w-full justify-start", railItem)}>
          <LogOut aria-hidden className="size-4" strokeWidth={1.5} />
          <SidebarLabel>Sign out</SidebarLabel>
        </button>
      </form>
    </div>
  );
}
