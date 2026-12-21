import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth/dal";
import { getDashboardCounts } from "@/lib/admin/products";
import { buttonClass } from "@/components/admin/form";

export const metadata = { title: "Dashboard | Admin" };

export default async function DashboardPage() {
  const admin = await requireAdmin();
  const counts = await getDashboardCounts();

  // Each figure links to the list that lets staff act on it.
  const stats = [
    { label: "Published products", value: counts.published, href: "/admin/products?status=PUBLISHED" },
    { label: "Drafts", value: counts.drafts, href: "/admin/products?status=DRAFT" },
    { label: "Published without a price", value: counts.unpriced, href: "/admin/products?status=PUBLISHED&price=none" },
    { label: "Marked out of stock", value: counts.outOfStock, href: "/admin/products?status=PUBLISHED&stock=out" },
    { label: "New quote requests", value: counts.newQuotes, href: "/admin/quotes" },
  ];

  return (
    <div className="max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">Signed in as {admin.name}.</p>
        </div>
        <Link href="/admin/products/new" className={buttonClass.primary}>
          <Plus aria-hidden className="size-5" strokeWidth={1.5} />
          Add product
        </Link>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-5">
        {stats.map((s) => {
          const body = (
            <>
              <dt className="text-sm text-muted-foreground">{s.label}</dt>
              <dd className="mt-2 text-3xl font-semibold tabular-nums">{s.value}</dd>
            </>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="bg-card p-5 transition-colors hover:bg-muted">
              {body}
            </Link>
          ) : (
            <div key={s.label} className="bg-card p-5">
              {body}
            </div>
          );
        })}
      </dl>
    </div>
  );
}
