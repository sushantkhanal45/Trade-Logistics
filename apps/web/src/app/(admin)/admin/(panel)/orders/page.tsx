import Link from "next/link";
import { Suspense } from "react";
import { listOrders, type OrderRow } from "@/lib/admin/orders";
import { listPageSize } from "@/lib/admin/page-size";
import { DEFAULT_ORDER_TAB, isOrderTab, ORDER_TAB_LABELS, ORDER_TABS, type OrderTab } from "@/lib/admin/order-workflow";
import { formatDateTime } from "@/lib/admin/format";
import { ABROAD, filterParams, hasFilters, parseOrderFilters, type OrderFilters } from "@/lib/admin/order-filters";
import { buttonClass, inputClass } from "@/components/admin/form";
import { HOME_COUNTRY } from "@/lib/countries";
import { OrderStatusBadge } from "@/components/admin/OrderStatusBadge";
import { LeadSearch, RowLink } from "@/components/admin/leads";
import { Pager } from "@/components/admin/Pager";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { FilterSelect } from "@/components/admin/FilterSelect";
import { cn } from "@/lib/utils";
import { Plus, X } from "lucide-react";
import { TabStrip } from "@/components/admin/TabStrip";
import { AlertsToggle } from "@/components/admin/AdminAlerts";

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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Orders</h1>
        <div className="flex items-center gap-2">
          {/* Desktop only: phones pause background tabs, so the Orders badge does the job there. */}
          <div className="hidden md:block">
            <AlertsToggle />
          </div>
          <Link href="/admin/orders/new" className={cn(buttonClass.primary, "shrink-0 px-4 sm:px-5")}>
            <Plus aria-hidden className="size-5" strokeWidth={1.5} />
            <span>
              Add <span className="hidden sm:inline">WhatsApp </span>order
            </span>
          </Link>
        </div>
      </div>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <OrderInbox searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrderInbox({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [sp, pageSize] = await Promise.all([searchParams, listPageSize()]);
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const view = pick("view");
  const tab: OrderTab = isOrderTab(view) ? view : DEFAULT_ORDER_TAB;
  const q = pick("q")?.trim() || undefined;

  const filters = parseOrderFilters(pick);
  const filtering = hasFilters(filters);

  const { rows, total, page, pageCount, counts, countries } = await listOrders(tab, q, filters, Number(pick("page") ?? 1), pageSize);

  const href = (next: { tab?: OrderTab; page?: number; q?: string | null; filters?: OrderFilters }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    const query = next.q === undefined ? q : next.q;
    if (t !== DEFAULT_ORDER_TAB) params.set("view", t);
    if (query) params.set("q", query);
    for (const [k, v] of Object.entries(filterParams(next.filters ?? filters))) params.set(k, v);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  return (
    <>
      <p className="mt-1 text-muted-foreground">
        {counts.ACTION === 0
          ? filtering
            ? "No orders in these filters need action."
            : "Nothing needs your action right now."
          : `${counts.ACTION} ${counts.ACTION === 1 ? "order needs" : "orders need"} action${filtering ? " in these filters" : ""}.`}
      </p>

      <TabStrip label="Filter orders" className="mt-8 overflow-x-auto">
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
      </TabStrip>

      <LeadSearch
        key={JSON.stringify({ q, tab, filters })}
        q={q}
        total={total}
        keep={{ view: tab !== DEFAULT_ORDER_TAB ? tab : undefined }}
        label="Search orders"
        placeholder="Order number, name, phone or product"
        clearHref={href({ q: null, page: 1 })}
        submitLabel="Apply"
      >
        <OrderFilterFields filters={filters} countries={countries} />
      </LeadSearch>

      {filtering && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            {total} {total === 1 ? "order" : "orders"}: {describeFilters(filters, countries)}
          </span>
          <Link href={href({ page: 1, filters: {} })} className="inline-flex items-center gap-1 text-primary hover:underline">
            <X aria-hidden className="size-4" />
            Clear filters
          </Link>
        </p>
      )}

      <div className="mt-6 rounded-lg border border-border bg-card">
        {rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">{q ? "No orders match this search." : filtering ? "No orders match these filters." : EMPTY[tab]}</p>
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

      <Pager page={page} pageCount={pageCount} pageSize={pageSize} shown={rows.length} total={total} href={(n) => href({ page: n })} />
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

const day = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function describeFilters(f: OrderFilters, countries: { code: string; name: string }[]): string {
  const parts: string[] = [];
  if (f.country === ABROAD) parts.push("outside Nepal");
  else if (f.country) parts.push(countries.find((c) => c.code === f.country)?.name ?? f.country);
  if (f.from && f.to) parts.push(f.from === f.to ? `placed on ${day(f.from)}` : `placed ${day(f.from)} to ${day(f.to)}`);
  else if (f.from) parts.push(`placed from ${day(f.from)}`);
  else if (f.to) parts.push(`placed up to ${day(f.to)}`);
  if (f.method) parts.push(f.method === "QR" ? "paid by QR" : "paid in cash");
  return parts.join(" · ");
}

/** Country, date range and payment method; submitted with the search box. Dates are Nepal days. */
function OrderFilterFields({ filters, countries }: { filters: OrderFilters; countries: { code: string; name: string }[] }) {
  const foreign = countries.filter((c) => c.code !== HOME_COUNTRY);
  // Keep a chosen country in the list even if its orders were since deleted.
  const known = !filters.country || filters.country === ABROAD || countries.some((c) => c.code === filters.country);
  return (
    <>
      <label className="min-w-0 flex-1 basis-[calc(50%-0.375rem)] sm:flex-none sm:basis-auto">
        <span className="sr-only">Country</span>
        <FilterSelect name="country" defaultValue={filters.country ?? ""} className={cn(inputClass, "sm:w-44")}>
          <option value="">All countries</option>
          <option value={HOME_COUNTRY}>Nepal</option>
          <option value={ABROAD}>Outside Nepal</option>
          {foreign.length > 0 && (
            <optgroup label="Country">
              {foreign.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          )}
          {!known && <option value={filters.country}>{filters.country}</option>}
        </FilterSelect>
      </label>
      <label className="min-w-0 flex-1 basis-[calc(50%-0.375rem)] sm:flex-none sm:basis-auto">
        <span className="sr-only">Payment method</span>
        <FilterSelect name="method" defaultValue={filters.method ?? ""} className={cn(inputClass, "sm:w-40")}>
          <option value="">Any payment</option>
          <option value="QR">QR</option>
          <option value="CASH">Cash</option>
        </FilterSelect>
      </label>
      <fieldset className="flex min-w-0 basis-full gap-3 sm:basis-auto sm:items-center sm:gap-2">
        <legend className="sr-only">Date placed (Nepal time)</legend>
        <label className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none sm:flex-row sm:items-center sm:gap-2">
          <span className="text-sm text-muted-foreground">From</span>
          <input type="date" name="from" defaultValue={filters.from} className={cn(inputClass, "min-w-0 sm:w-40")} />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none sm:flex-row sm:items-center sm:gap-2">
          <span className="text-sm text-muted-foreground">To</span>
          <input type="date" name="to" defaultValue={filters.to} className={cn(inputClass, "min-w-0 sm:w-40")} />
        </label>
      </fieldset>
    </>
  );
}
