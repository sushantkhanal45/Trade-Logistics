import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowRight, ImageOff } from "lucide-react";
import { findExactRecord, searchAdmin, type AdminSearchResults } from "@/lib/admin/search";
import { formatDateTime } from "@/lib/admin/format";
import { AdminSearchBox } from "@/components/admin/AdminSearch";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { InquiryTypeLabel } from "@/components/admin/InquiryTypeLabel";
import { LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { OrderStatusBadge } from "@/components/admin/OrderStatusBadge";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { RowLink } from "@/components/admin/leads";

export const metadata = { title: "Search | Admin" };

const npr = (paisa: number) => `NPR ${(paisa / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function SearchPage({ searchParams }: PageProps<"/admin/search">) {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-3xl font-semibold tracking-tight">Search</h1>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: Pick<PageProps<"/admin/search">, "searchParams">) {
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw.trim() : "";

  // An exact order number or reference opens that record.
  const exact = q ? await findExactRecord(q) : null;
  if (exact) redirect(exact);

  const r = q ? await searchAdmin(q) : null;
  const found = r ? countFound(r) : 0;

  return (
    <>
      <AdminSearchBox variant="page" q={q} autoFocus={!q} className="mt-6 max-w-2xl" />
      {!r ? (
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Find products, categories, orders, quote requests and enquiries by name, phone number, order number or
          reference, or jump to an admin page such as “import” or “settings”. Press <Kbd>/</Kbd> anywhere in the admin
          to search.
        </p>
      ) : found === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-border bg-card px-5 py-10 text-center text-muted-foreground">
          Nothing matches “{r.q}”. Try part of a name, the last digits of a phone number, or an order number.
        </p>
      ) : (
        <div className="mt-8 space-y-6">
          {r.pages.length > 0 && (
            <Group title="Pages" count={r.pages.length}>
              {r.pages.map((p) => (
                <Row key={p.href}>
                  <RowLink href={p.href}>{p.title}</RowLink>
                  <span className="block text-sm text-muted-foreground">{p.description}</span>
                </Row>
              ))}
            </Group>
          )}

          {r.orders.total > 0 && (
            <Group title="Orders" count={r.orders.total} more={more(r.orders, `/admin/orders?view=ALL&q=${enc(r.q)}`)}>
              {r.orders.rows.map((o) => (
                <Row key={o.id} aside={<OrderStatusBadge status={o.status} />}>
                  <RowLink href={`/admin/orders/${o.id}`}>{o.customerName}</RowLink>
                  <Meta>
                    <span className="font-mono">{o.orderNo}</span> · {npr(o.totalPaisa)} · {o.mobile} · {formatDateTime(o.createdAt)}
                  </Meta>
                </Row>
              ))}
            </Group>
          )}

          {r.quotes.total > 0 && (
            <Group title="Quote requests" count={r.quotes.total} more={more(r.quotes, `/admin/quotes?status=ALL&q=${enc(r.q)}`)}>
              {r.quotes.rows.map((d) => (
                <Row key={d.id} aside={<LeadStatusBadge status={d.status} />}>
                  <RowLink href={`/admin/quotes/${d.id}`}>{d.name}</RowLink>
                  <Meta>
                    <span className="font-mono">{d.refNo}</span>
                    {d.businessName && ` · ${d.businessName}`} · {d.mobile} · {formatDateTime(d.createdAt)}
                  </Meta>
                </Row>
              ))}
            </Group>
          )}

          {r.enquiries.total > 0 && (
            <Group title="Enquiries" count={r.enquiries.total} more={more(r.enquiries, `/admin/enquiries?status=ALL&q=${enc(r.q)}`)}>
              {r.enquiries.rows.map((d) => (
                <Row key={d.id} aside={<LeadStatusBadge status={d.status} />}>
                  <RowLink href={`/admin/enquiries/${d.id}`}>{d.name}</RowLink>
                  <Meta>
                    <InquiryTypeLabel type={d.type} /> · <span className="font-mono">{d.refNo}</span> · {d.mobile} ·{" "}
                    {formatDateTime(d.createdAt)}
                  </Meta>
                </Row>
              ))}
            </Group>
          )}

          {r.products.total > 0 && (
            <Group title="Products" count={r.products.total} more={more(r.products, `/admin/products?q=${enc(r.q)}`)}>
              {r.products.rows.map((p) => (
                <Row key={p.id} aside={<StatusBadge status={p.status} />}>
                  <div className="flex items-center gap-3">
                    <Thumb src={p.imageUrl} />
                    <div className="min-w-0">
                      <RowLink href={`/admin/products/${p.id}`}>{p.name}</RowLink>
                      <Meta>
                        {p.nameNe && <span lang="ne">{p.nameNe} · </span>}
                        {p.category}
                      </Meta>
                    </div>
                  </div>
                </Row>
              ))}
            </Group>
          )}

          {r.categories.length > 0 && (
            <Group title="Categories" count={r.categories.length}>
              {r.categories.map((c) => (
                <Row key={c.id}>
                  <RowLink href={`/admin/categories/${c.id}`}>{c.name}</RowLink>
                  {c.nameNe && (
                    <span lang="ne" className="block text-sm text-muted-foreground">
                      {c.nameNe}
                    </span>
                  )}
                </Row>
              ))}
            </Group>
          )}
        </div>
      )}
    </>
  );
}

const enc = encodeURIComponent;

function countFound(r: AdminSearchResults) {
  return r.pages.length + r.orders.total + r.quotes.total + r.enquiries.total + r.products.total + r.categories.length;
}

/** "See all" only when the group shows fewer rows than it found. */
function more(group: { total: number; rows: unknown[] }, href: string) {
  return group.total > group.rows.length ? { href, total: group.total } : undefined;
}

function Group({
  title,
  count,
  more,
  children,
}: {
  title: string;
  count: number;
  more?: { href: string; total: number };
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="rounded-lg border border-border bg-card">
      <header className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
        <h2 className="font-semibold">
          {title} <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
        </h2>
        {more && (
          <Link href={more.href} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            See all {more.total}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )}
      </header>
      <ul className="divide-y divide-border">{children}</ul>
    </section>
  );
}

function Row({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  return (
    <li className="group relative flex items-start justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
      <div className="min-w-0">{children}</div>
      {aside && <span className="shrink-0 text-sm">{aside}</span>}
    </li>
  );
}

function Meta({ children }: { children: ReactNode }) {
  return <span className="mt-0.5 block text-sm text-muted-foreground tabular-nums">{children}</span>;
}

function Thumb({ src }: { src: string | null }) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-muted text-muted-foreground">
      {src ? <Image src={src} alt="" fill sizes="40px" className="object-cover" /> : <ImageOff aria-hidden className="size-4" />}
    </span>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-border bg-muted px-1.5 font-mono text-sm text-foreground">{children}</kbd>;
}
