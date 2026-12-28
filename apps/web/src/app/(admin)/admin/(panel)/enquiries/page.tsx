import { Suspense } from "react";
import { Clock } from "lucide-react";
import { INQUIRY_TYPE_LABELS, isInquiryType, listInquiries, type InquiryType } from "@/lib/admin/inquiries";
import { INQUIRY_TYPES } from "@/models";
import { INQUIRY_KEEP_DAYS } from "@/models/enums";
import { EXPIRY_WARNING_DAYS } from "@/lib/admin/enquiry-expiry";
import { isLeadTab, type LeadTab } from "@/lib/admin/leads";
import { listPageSize } from "@/lib/admin/page-size";
import { formatDateTime } from "@/lib/admin/format";
import { FlashToast } from "@/components/admin/FlashToast";
import { inputClass } from "@/components/admin/form";
import { LeadStatusBadge } from "@/components/admin/LeadStatusBadge";
import { InquiryTypeLabel } from "@/components/admin/InquiryTypeLabel";
import { DEFAULT_LEAD_TAB, LeadSearch, LeadTabs, RowLink } from "@/components/admin/leads";
import { Pager } from "@/components/admin/Pager";
import { ContentSkeleton } from "@/components/admin/ContentSkeleton";
import { cn } from "@/lib/utils";
import { FilterSelect } from "@/components/admin/FilterSelect";

export const metadata = { title: "Enquiries | Admin" };

const EMPTY: Record<LeadTab, string> = {
  NEW: "No new enquiries. Everything has been picked up.",
  IN_PROGRESS: "Nothing in progress.",
  HANDLED: "No handled enquiries yet.",
  ALL: "No enquiries yet. Messages from the contact and import & export forms appear here.",
};

export default function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  return (
    <div className="max-w-[1100px]">
      <h1 className="text-3xl font-semibold tracking-tight">Enquiries</h1>
      <Suspense fallback={<ContentSkeleton className="mt-2" />}>
        <EnquiryInbox searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function EnquiryInbox({ searchParams }: Pick<PageProps<"/admin/enquiries">, "searchParams">) {
  const [sp, pageSize] = await Promise.all([searchParams, listPageSize()]);
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const status = pick("status");
  const tab: LeadTab = isLeadTab(status) ? status : DEFAULT_LEAD_TAB;
  const typeParam = pick("type");
  const type: InquiryType | undefined = isInquiryType(typeParam) ? typeParam : undefined;
  const q = pick("q")?.trim() || undefined;

  const { rows, total, page, pageCount, counts } = await listInquiries(tab, type, q, Number(pick("page") ?? 1), pageSize);

  const href = (next: { tab?: LeadTab; page?: number; q?: string | null }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    const query = next.q === undefined ? q : next.q;
    if (t !== DEFAULT_LEAD_TAB) params.set("status", t);
    if (type) params.set("type", type);
    if (query) params.set("q", query);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `/admin/enquiries?${qs}` : "/admin/enquiries";
  };

  const kind = type ? `${INQUIRY_TYPE_LABELS[type].toLowerCase()} ` : "";

  return (
    <>
      {pick("deleted") === "1" && <FlashToast param="deleted" message="Enquiry deleted" />}
      <p className="mt-1 text-muted-foreground">
        {counts.NEW === 0
          ? `No new ${kind}enquiries waiting.`
          : `${counts.NEW} new ${kind}${counts.NEW === 1 ? "enquiry" : "enquiries"} waiting for a reply.`}
      </p>
      <p className="mt-4 flex items-start gap-2.5 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <Clock aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-hover" strokeWidth={2} />
        <span>
          <span className="font-medium text-foreground">
            Enquiries are deleted automatically {INQUIRY_KEEP_DAYS} days after they arrive
          </span>
          , even if nobody has replied. When one has {EXPIRY_WARNING_DAYS} days or less left, you&apos;ll see a red “Deletes in … days” next to it.
        </span>
      </p>

      <LeadTabs current={tab} counts={counts} href={(t) => href({ tab: t, page: 1 })} />
      <LeadSearch
        key={JSON.stringify({ q, tab, type })}
        q={q}
        total={total}
        keep={{ status: tab !== DEFAULT_LEAD_TAB ? tab : undefined }}
        label="Search enquiries"
        clearHref={href({ q: null, page: 1 })}
      >
        <label className="min-w-40 flex-1 sm:min-w-0 sm:flex-none">
          <span className="sr-only">Type</span>
          <FilterSelect name="type" defaultValue={type ?? ""} className={cn(inputClass, "sm:w-48")}>
            <option value="">All types</option>
            {INQUIRY_TYPES.map((v) => (
              <option key={v} value={v}>
                {INQUIRY_TYPE_LABELS[v]}
              </option>
            ))}
          </FilterSelect>
        </label>
      </LeadSearch>

      <div className="mt-6 rounded-lg border border-border bg-card">
        {rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-muted-foreground">
            {q ? "No enquiries match this search." : type ? "No enquiries of this type here." : EMPTY[tab]}
          </p>
        ) : (
          <>
            <table className="hidden w-full table-fixed text-left text-sm lg:table">
              <colgroup>
                <col className="w-[26%]" />
                <col />
                <col className="w-44" />
                <col className="w-32" />
              </colgroup>
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">From</th>
                  <th scope="col" className="px-5 py-3 font-medium">About</th>
                  <th scope="col" className="px-5 py-3 font-medium">Received</th>
                  <th scope="col" className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="group relative transition-colors hover:bg-muted/60">
                    <td className="px-5 py-3.5">
                      <RowLink href={`/admin/enquiries/${r.id}`}>{r.name}</RowLink>
                      {r.businessName && <span className="block truncate text-muted-foreground">{r.businessName}</span>}
                      <span className="block text-muted-foreground tabular-nums">{r.mobile}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <InquiryTypeLabel type={r.type} />
                      <span className="mt-0.5 block truncate">{r.summary}</span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="block tabular-nums">{formatDateTime(r.createdAt)}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{r.refNo}</span>
                      {r.deletion && <span className="block text-xs font-semibold text-destructive">{r.deletion}</span>}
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
                      <RowLink href={`/admin/enquiries/${r.id}`}>{r.name}</RowLink>
                      {r.businessName && <span className="block truncate text-sm text-muted-foreground">{r.businessName}</span>}
                    </div>
                    <span className="shrink-0 text-sm">
                      <LeadStatusBadge status={r.status} />
                    </span>
                  </div>
                  <p className="mt-2 text-sm">
                    <InquiryTypeLabel type={r.type} />
                    <span className="mt-0.5 block line-clamp-2">{r.summary}</span>
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                    {formatDateTime(r.createdAt)} · {r.mobile}
                  </p>
                  {r.deletion && <p className="mt-1 text-sm font-semibold text-destructive">{r.deletion}</p>}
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
