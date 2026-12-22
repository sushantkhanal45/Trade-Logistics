import Link from "next/link";
import { Suspense } from "react";
import { Plus, TriangleAlert } from "lucide-react";
import { requireAdmin } from "@/lib/auth/dal";
import { getDashboardCounts } from "@/lib/admin/products";
import { countOrdersNeedingAction } from "@/lib/admin/orders";
import { outboxHealth } from "@/lib/outbox";
import { retryOutbox } from "@/actions/admin/outbox";
import { buttonClass } from "@/components/admin/form";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard | Admin" };

type Stat = { label: string; value: number; href: string };

/** Wide-screen columns by tile count, written out so Tailwind sees each class. */
const COLUMNS: Record<number, string> = { 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" };

export default function DashboardPage() {
  return (
    <div className="max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <Link href="/admin/products/new" className={buttonClass.primary}>
          <Plus aria-hidden className="size-5" strokeWidth={1.5} />
          Add product
        </Link>
      </div>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <Overview />
      </Suspense>
    </div>
  );
}

async function Overview() {
  const admin = await requireAdmin();
  const [counts, ordersNeedingAction, sheet, email] = await Promise.all([
    getDashboardCounts(),
    countOrdersNeedingAction(),
    outboxHealth("sheet.sync"),
    outboxHealth("email.send"),
  ]);

  // Each figure links to the list where staff can act on it.
  const waiting: Stat[] = [
    // Orders to confirm (from abroad) or payments to verify; /admin/orders opens on exactly these.
    { label: "Orders needing action", value: ordersNeedingAction, href: "/admin/orders" },
    { label: "New quote requests", value: counts.newQuotes, href: "/admin/quotes" },
    { label: "New enquiries", value: counts.newInquiries, href: "/admin/enquiries" },
  ];
  const catalogue: Stat[] = [
    { label: "Published products", value: counts.published, href: "/admin/products?status=PUBLISHED" },
    { label: "Drafts", value: counts.drafts, href: "/admin/products?status=DRAFT" },
    { label: "Published without a price", value: counts.unpriced, href: "/admin/products?status=PUBLISHED&price=none" },
    { label: "Marked out of stock", value: counts.outOfStock, href: "/admin/products?status=PUBLISHED&stock=out" },
  ];

  return (
    <>
      <p className="mt-1 text-muted-foreground">Signed in as {admin.name}.</p>
      <OutboxStatus {...sheet} text={SHEET_TEXT} />
      <OutboxStatus {...email} text={EMAIL_TEXT} />
      <StatGroup title="Needs attention" stats={waiting} highlight />
      <StatGroup title="Catalogue" stats={catalogue} />
    </>
  );
}

type OutboxText = {
  count: (n: number) => string;
  notConnected: (n: string) => string;
  failed: (n: string) => string;
  failing: (n: string) => string;
  said: string;
};

const SHEET_TEXT: OutboxText = {
  count: (n) => (n === 1 ? "1 record" : `${n} records`),
  notConnected: (n) => `The Google Sheet isn't connected yet. ${n} will be copied to it once it is.`,
  failed: (n) => `${n} could not be copied to the Google Sheet.`,
  failing: (n) => `Copying to the Google Sheet is failing; ${n} waiting. It retries by itself.`,
  said: "Google said",
};

const EMAIL_TEXT: OutboxText = {
  count: (n) => (n === 1 ? "1 email" : `${n} emails`),
  notConnected: (n) => `Email isn't set up yet. ${n} will be sent once it is.`,
  failed: (n) => `${n} could not be sent.`,
  failing: (n) => `Sending email is failing; ${n} waiting. It retries by itself.`,
  said: "Resend said",
};

/**
 * Background copies to the Google Sheet (FR-17) and emails (FR-10). Silent while they work;
 * jobs that are merely queued for a moment are normal. Speaks up when the service isn't
 * set up or keeps failing.
 */
function OutboxStatus({
  configured,
  waiting,
  failed,
  lastError,
  text,
}: Awaited<ReturnType<typeof outboxHealth>> & { text: OutboxText }) {
  if (!configured) {
    if (waiting === 0) return null;
    return (
      <p className="mt-6 rounded-lg border border-border bg-muted/50 px-5 py-4 text-sm">
        {text.notConnected(text.count(waiting))}
      </p>
    );
  }
  if (failed === 0 && !(waiting > 0 && lastError)) return null;
  return (
    <div role="status" className="mt-6 flex flex-wrap items-start gap-x-6 gap-y-3 rounded-lg border border-destructive/30 bg-destructive/5 px-5 py-4 text-sm">
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{failed > 0 ? text.failed(text.count(failed)) : text.failing(text.count(waiting))}</p>
        {lastError && (
          <p className="mt-1 break-words text-muted-foreground">
            {text.said}: {lastError}
          </p>
        )}
      </div>
      {failed > 0 && (
        <form action={retryOutbox}>
          <button type="submit" className={buttonClass.outline}>
            Try again
          </button>
        </form>
      )}
    </div>
  );
}

/** `highlight` marks non-zero counts, for figures that mean someone is waiting. */
function StatGroup({ title, stats, highlight }: { title: string; stats: Stat[]; highlight?: boolean }) {
  return (
    <section className="mt-10">
      <h2 className="text-sm font-medium tracking-wider text-muted-foreground uppercase">{title}</h2>
      <dl className={cn("mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border max-lg:[&>:last-child:nth-child(odd)]:col-span-2", COLUMNS[stats.length] ?? "lg:grid-cols-4")}>
        {stats.map((s) => (
          // A <dl> may only hold <div>/<dt>/<dd>, so the label is the link and its ::after covers the tile.
          <div key={s.label} className="relative bg-card p-5 transition-colors hover:bg-muted">
            <dt className="text-sm text-muted-foreground">
              <Link
                href={s.href}
                className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
              >
                {s.label}
              </Link>
            </dt>
            <dd className={cn("mt-2 text-3xl font-semibold tabular-nums", highlight && s.value > 0 && "text-accent-hover")}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
