import Link from "next/link";
import { Search, X } from "lucide-react";
import { isQuoteTab, listQuotes, QUOTES_PAGE_SIZE, type QuoteRow, type QuoteTab } from "@/lib/admin/quotes";
import { formatDateTime } from "@/lib/admin/format";
import { buttonClass, inputClass } from "@/components/admin/form";
import { LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { Pager } from "@/components/admin/Pager";
import { cn } from "@/lib/utils";

export const metadata = { title: "Quote requests | Admin" };

const TABS: { tab: QuoteTab; label: string }[] = [
  { tab: "NEW", label: "New" },
  { tab: "IN_PROGRESS", label: "In progress" },
  { tab: "HANDLED", label: "Handled" },
  { tab: "ALL", label: "All" },
];

const EMPTY: Record<QuoteTab, string> = {
  NEW: "No new requests. Everything has been picked up.",
  IN_PROGRESS: "Nothing in progress.",
  HANDLED: "No handled requests yet.",
  ALL: "No quote requests yet. They appear here when customers send the quote form.",
};

/** "New" is the default tab: it is the work waiting for someone. */
const DEFAULT_TAB: QuoteTab = "NEW";

export default async function QuotesPage({ searchParams }: PageProps<"/admin/quotes">) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const tab = isQuoteTab(pick("status")) ? (pick("status") as QuoteTab) : DEFAULT_TAB;
  const q = pick("q")?.trim() || undefined;

  const { rows, total, page, pageCount, counts } = await listQuotes(tab, q, Number(pick("page") ?? 1));

  const href = (next: { tab?: QuoteTab; page?: number; q?: string | null }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    const query = next.q === undefined ? q : next.q;
    if (t !== DEFAULT_TAB) params.set("status", t);
    if (query) params.set("q", query);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin/quotes?${qs}` : "/admin/quotes";
  };

  return (
    <div className="max-w-[1100px]">
      <h1 className="text-3xl font-semibold tracking-tight">Quote requests</h1>
      <p className="mt-1 text-muted-foreground">
        {counts.NEW === 0 ? "No new requests waiting." : `${counts.NEW} new ${counts.NEW === 1 ? "request" : "requests"} waiting for a reply.`}
      </p>

      {/* Tabs are links, so each view has its own URL and works with back/forward. */}
      {/* Phones: four equal columns, count under the label. Wider: one row of tabs. */}
      <nav aria-label="Filter by status" className="mt-8">
        <ul className="grid grid-cols-4 border-b border-border sm:flex sm:gap-1">
          {TABS.map(({ tab: t, label }) => {
            const active = t === tab;
            return (
              <li key={t}>
                <Link
                  href={href({ tab: t, page: 1 })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px flex h-full min-h-14 flex-col items-center justify-center gap-1 border-b-2 px-1 text-sm font-medium transition-colors",
                    "sm:h-11 sm:min-h-0 sm:flex-row sm:gap-2 sm:px-3 sm:text-base",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    active
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "rounded-full px-2 text-sm tabular-nums",
                      active ? "bg-primary text-on-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {counts[t]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <form method="get" role="search" className="mt-5 flex gap-3">
        {tab !== DEFAULT_TAB && <input type="hidden" name="status" value={tab} />}
        <label className="relative flex-1">
          <span className="sr-only">Search quote requests</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Reference, name, business or mobile"
            className={cn(inputClass, "pl-9")}
          />
        </label>
        <button type="submit" className={buttonClass.outline}>
          Search
        </button>
      </form>
      {q && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            {total} {total === 1 ? "result" : "results"} for “{q}”
          </span>
          <Link href={href({ q: null, page: 1 })} className="inline-flex items-center gap-1 text-primary hover:underline">
            <X aria-hidden className="size-4" />
            Clear search
          </Link>
        </p>
      )}

      <div className="mt-6 rounded-lg border border-border bg-card">
        {rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">
            {q ? "No requests match this search." : EMPTY[tab]}
          </p>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm lg:table">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Customer</th>
                  <th scope="col" className="px-5 py-3 font-medium">Items</th>
                  <th scope="col" className="px-5 py-3 font-medium">Received</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="group relative transition-colors hover:bg-muted/60">
                    <td className="px-5 py-3.5">
                      <QuoteLink quote={r} />
                      <span className="block text-muted-foreground">
                        {r.businessName ? `${r.businessName} · ` : ""}
                        <span className="tabular-nums">{r.mobile}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Items quote={r} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="block tabular-nums">{formatDateTime(r.createdAt)}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{r.refNo}</span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <LeadStatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y divide-border lg:hidden">
              {rows.map((r) => (
                <li key={r.id} className="group relative px-4 py-4 hover:bg-muted/60">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <QuoteLink quote={r} />
                      {r.businessName && <span className="block truncate text-sm text-muted-foreground">{r.businessName}</span>}
                    </div>
                    <span className="shrink-0 text-sm">
                      <LeadStatusBadge status={r.status} />
                    </span>
                  </div>
                  <p className="mt-2 text-sm">
                    <Items quote={r} />
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                    {formatDateTime(r.createdAt)} · {r.mobile}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Pager
        page={page}
        pageCount={pageCount}
        pageSize={QUOTES_PAGE_SIZE}
        shown={rows.length}
        total={total}
        href={(n) => href({ page: n })}
      />
    </div>
  );
}

/** Covers the whole row or card (see ProductLink on the products page). */
function QuoteLink({ quote }: { quote: QuoteRow }) {
  return (
    <Link
      href={`/admin/quotes/${quote.id}`}
      className="font-medium outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
    >
      {quote.name}
    </Link>
  );
}

function Items({ quote }: { quote: QuoteRow }) {
  return (
    <>
      {quote.firstItem}
      {quote.moreItems > 0 && (
        <span className="text-muted-foreground">
          {" "}
          + {quote.moreItems} more
        </span>
      )}
    </>
  );
}
