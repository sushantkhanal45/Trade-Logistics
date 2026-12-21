import { Suspense } from "react";
import { listQuotes, type QuoteRow } from "@/lib/admin/quotes";
import { isLeadTab, LEADS_PAGE_SIZE, type LeadTab } from "@/lib/admin/leads";
import { formatDateTime } from "@/lib/admin/format";
import { LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { DEFAULT_LEAD_TAB, LeadSearch, LeadTabs, RowLink } from "@/components/admin/leads";
import { Pager } from "@/components/admin/Pager";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";

export const metadata = { title: "Quote requests | Admin" };

const EMPTY: Record<LeadTab, string> = {
  NEW: "No new requests. Everything has been picked up.",
  IN_PROGRESS: "Nothing in progress.",
  HANDLED: "No handled requests yet.",
  ALL: "No quote requests yet. They appear here when customers send the quote form.",
};

export default function QuotesPage({ searchParams }: PageProps<"/admin/quotes">) {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-3xl font-semibold tracking-tight">Quote requests</h1>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <QuoteInbox searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function QuoteInbox({ searchParams }: Pick<PageProps<"/admin/quotes">, "searchParams">) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const status = pick("status");
  const tab: LeadTab = isLeadTab(status) ? status : DEFAULT_LEAD_TAB;
  const q = pick("q")?.trim() || undefined;

  const { rows, total, page, pageCount, counts } = await listQuotes(tab, q, Number(pick("page") ?? 1));

  const href = (next: { tab?: LeadTab; page?: number; q?: string | null }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    const query = next.q === undefined ? q : next.q;
    if (t !== DEFAULT_LEAD_TAB) params.set("status", t);
    if (query) params.set("q", query);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin/quotes?${qs}` : "/admin/quotes";
  };

  return (
    <>
      <p className="mt-1 text-muted-foreground">
        {counts.NEW === 0 ? "No new requests waiting." : `${counts.NEW} new ${counts.NEW === 1 ? "request" : "requests"} waiting for a reply.`}
      </p>

      <LeadTabs current={tab} counts={counts} href={(t) => href({ tab: t, page: 1 })} />
      <LeadSearch
        q={q}
        total={total}
        keep={{ status: tab !== DEFAULT_LEAD_TAB ? tab : undefined }}
        label="Search quote requests"
        clearHref={href({ q: null, page: 1 })}
      />

      <div className="mt-6 rounded-lg border border-border bg-card">
        {rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">{q ? "No requests match this search." : EMPTY[tab]}</p>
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
                      <RowLink href={`/admin/quotes/${r.id}`}>{r.name}</RowLink>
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
                      <RowLink href={`/admin/quotes/${r.id}`}>{r.name}</RowLink>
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

      <Pager page={page} pageCount={pageCount} pageSize={LEADS_PAGE_SIZE} shown={rows.length} total={total} href={(n) => href({ page: n })} />
    </>
  );
}

function Items({ quote }: { quote: QuoteRow }) {
  return (
    <>
      {quote.firstItem}
      {quote.moreItems > 0 && <span className="text-muted-foreground"> + {quote.moreItems} more</span>}
    </>
  );
}
