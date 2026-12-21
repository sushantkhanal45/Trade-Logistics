import Link from "next/link";
import { Suspense } from "react";
import { listOrders, ORDERS_PAGE_SIZE, type OrderRow } from "@/lib/admin/orders";
import { DEFAULT_ORDER_TAB, isOrderTab, ORDER_TAB_LABELS, ORDER_TABS, type OrderTab } from "@/lib/admin/order-workflow";
import { formatDateTime } from "@/lib/admin/format";
import { OrderStatusBadge } from "@/components/admin/OrderStatusBadge";
import { LeadSearch, RowLink } from "@/components/admin/leads";
import { Pager } from "@/components/admin/Pager";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { cn } from "@/lib/utils";

export const metadata = { title: "Orders | Admin" };

const EMPTY: Record<OrderTab, string> = {
  ACTION: "Nothing to do. No totals to confirm and no payments to check.",
  UNPAID: "No orders waiting for payment.",
  FULFIL: "Nothing to prepare or deliver.",
  CLOSED: "No completed or cancelled orders yet.",
  ALL: "No orders yet. They appear here when customers check out.",
};

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-3xl font-semibold tracking-tight">Orders</h1>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <OrderInbox searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrderInbox({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const view = pick("view");
  const tab: OrderTab = isOrderTab(view) ? view : DEFAULT_ORDER_TAB;
  const q = pick("q")?.trim() || undefined;

  const { rows, total, page, pageCount, counts } = await listOrders(tab, q, Number(pick("page") ?? 1));

  const href = (next: { tab?: OrderTab; page?: number; q?: string | null }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    const query = next.q === undefined ? q : next.q;
    if (t !== DEFAULT_ORDER_TAB) params.set("view", t);
    if (query) params.set("q", query);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  return (
    <>
      <p className="mt-1 text-muted-foreground">
        {counts.ACTION === 0 ? "No orders waiting for you." : `${counts.ACTION} ${counts.ACTION === 1 ? "order needs" : "orders need"} action.`}
      </p>

      <nav aria-label="Filter orders" className="mt-8 overflow-x-auto">
        <ul className="flex min-w-max gap-1 border-b border-border">
          {ORDER_TABS.map((t) => {
            const active = t === tab;
            return (
              <li key={t}>
                <Link
                  href={href({ tab: t, page: 1 })}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px flex h-11 items-center gap-2 border-b-2 px-3 font-medium whitespace-nowrap transition-colors",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {ORDER_TAB_LABELS[t]}
                  <span className={cn("rounded-full px-2 text-sm tabular-nums", active ? "bg-primary text-on-primary" : "bg-muted text-muted-foreground")}>
                    {counts[t]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <LeadSearch
        q={q}
        total={total}
        keep={{ view: tab !== DEFAULT_ORDER_TAB ? tab : undefined }}
        label="Search orders"
        placeholder="Order number, name or phone"
        clearHref={href({ q: null, page: 1 })}
      />

      <div className="mt-6 rounded-lg border border-border bg-card">
        {rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">{q ? "No orders match this search." : EMPTY[tab]}</p>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm lg:table">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Customer</th>
                  <th scope="col" className="px-5 py-3 font-medium">Items</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Total</th>
                  <th scope="col" className="px-5 py-3 font-medium">Placed</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="group relative transition-colors hover:bg-muted/60">
                    <td className="px-5 py-3.5">
                      <RowLink href={`/admin/orders/${r.id}`}>{r.customerName}</RowLink>
                      <span className="block text-muted-foreground">
                        <span className="tabular-nums">{r.mobile}</span>
                        {r.abroad && ` · ${r.abroad}`}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <Items order={r} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">{npr(r.totalPaisa)}</td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="block tabular-nums">{formatDateTime(r.createdAt)}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{r.orderNo}</span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <OrderStatusBadge status={r.status} overdue={r.overdue} />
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
                      <RowLink href={`/admin/orders/${r.id}`}>{r.customerName}</RowLink>
                      <span className="block font-mono text-xs text-muted-foreground">{r.orderNo}</span>
                    </div>
                    <span className="shrink-0 text-right text-sm">
                      <span className="block font-medium tabular-nums">{npr(r.totalPaisa)}</span>
                      <OrderStatusBadge status={r.status} overdue={r.overdue} />
                    </span>
                  </div>
                  <p className="mt-2 text-sm">
                    <Items order={r} />
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                    {formatDateTime(r.createdAt)} · {r.mobile}
                    {r.abroad && ` · ${r.abroad}`}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <Pager page={page} pageCount={pageCount} pageSize={ORDERS_PAGE_SIZE} shown={rows.length} total={total} href={(n) => href({ page: n })} />
    </>
  );
}

function Items({ order }: { order: OrderRow }) {
  return (
    <>
      {order.firstItem}
      {order.moreItems > 0 && <span className="text-muted-foreground"> + {order.moreItems} more</span>}
    </>
  );
}
