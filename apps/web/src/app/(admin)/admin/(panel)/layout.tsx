import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink, LogOut } from "lucide-react";
import { site } from "@/config/site";
import { logout } from "@/actions/admin/auth";
import { requireAdmin } from "@/lib/auth/dal";
import { AdminNav, AdminNavLinks } from "@/components/admin/AdminNav";
import { buttonClass } from "@/components/admin/form";
import { cn } from "@/lib/utils";

/**
 * Signed-in admin shell. The sidebar is static and prerendered; the account block and
 * the page read the session, so each sits behind its own Suspense boundary.
 */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <aside className="flex flex-col gap-3 border-b border-border bg-card px-2 py-3 md:sticky md:top-0 md:h-dvh md:gap-6 md:border-r md:border-b-0 md:px-4 md:py-6">
        <div className="flex items-center justify-between px-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-primary">Admin</p>
            <p className="font-semibold leading-tight">{site.shortName}</p>
          </div>
          {/* Phones: sign out from the top bar; the full account block is desktop-only. */}
          <form action={logout} className="md:hidden">
            <button type="submit" aria-label="Sign out" className={cn(buttonClass.ghost, "w-11 px-0")}>
              <LogOut aria-hidden className="size-5" strokeWidth={1.5} />
            </button>
          </form>
        </div>
        <Suspense fallback={<AdminNavLinks pathname={null} />}>
          <AdminNav />
        </Suspense>
        <div className="hidden flex-col gap-1 md:mt-auto md:flex">
          <Link href="/en" target="_blank" className={cn(buttonClass.ghost, "justify-start")}>
            <ExternalLink aria-hidden className="size-4" strokeWidth={1.5} />
            View website
          </Link>
          <Suspense fallback={<div className="h-[88px]" />}>
            <Account />
          </Suspense>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-8 md:px-10 md:py-10">
        <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      </main>
    </div>
  );
}

async function Account() {
  const admin = await requireAdmin();
  return (
    <div className="border-t border-border pt-4">
      <p className="px-3 text-sm font-medium">{admin.name}</p>
      <p className="truncate px-3 text-sm text-muted-foreground">{admin.email}</p>
      <form action={logout} className="mt-2">
        <button type="submit" className={cn(buttonClass.ghost, "w-full justify-start")}>
          <LogOut aria-hidden className="size-4" strokeWidth={1.5} />
          Sign out
        </button>
      </form>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div aria-busy="true" className="max-w-[1100px]">
      <div className="h-8 w-48 rounded bg-border/60" />
      <div className="mt-8 h-64 rounded-lg border border-border bg-card" />
    </div>
  );
}
