import Link from "next/link";
import type { ReactNode } from "react";
import { Mail, MessageCircle, Phone, Search, X } from "lucide-react";
import type { LeadActivity, LeadTab } from "@/lib/admin/leads";
import { formatDateTime, phoneDigits } from "@/lib/admin/format";
import { buttonClass, inputClass } from "@/components/admin/form";
import { LEAD_STATUS_LABELS } from "@/models/enums";
import { cn } from "@/lib/utils";

// Building blocks shared by the enquiry, order, search and settings screens.

const TABS: { tab: LeadTab; label: string }[] = [
  { tab: "NEW", label: "New" },
  { tab: "IN_PROGRESS", label: "In progress" },
  { tab: "HANDLED", label: "Handled" },
  { tab: "ALL", label: "All" },
];

/** "New" is the default tab: it is the work waiting for someone. */
export const DEFAULT_LEAD_TAB: LeadTab = "NEW";

/** Status tabs as links, so each view has its own URL and works with back/forward. */
export function LeadTabs({
  current,
  counts,
  href,
}: {
  current: LeadTab;
  counts: Record<LeadTab, number>;
  href: (tab: LeadTab) => string;
}) {
  return (
    // Phones: four equal columns, count under the label. Wider: one row of tabs.
    <nav aria-label="Filter by status" className="mt-8">
      <ul className="grid grid-cols-4 border-b border-border sm:flex sm:gap-1">
        {TABS.map(({ tab, label }) => {
          const active = tab === current;
          return (
            <li key={tab}>
              <Link
                href={href(tab)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex h-full min-h-14 flex-col items-center justify-center gap-1 border-b-2 px-1 text-sm font-medium transition-colors",
                  "sm:h-11 sm:min-h-0 sm:flex-row sm:gap-2 sm:px-3 sm:text-base",
                  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
                <span
                  className={cn(
                    "rounded-full px-2 text-sm tabular-nums",
                    active ? "bg-primary text-on-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {counts[tab]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** GET search form; `keep` carries the other filters through a new search. */
export function LeadSearch({
  q,
  total,
  keep,
  label,
  clearHref,
  placeholder = "Reference, name, business or phone",
  submitLabel = "Search",
  children,
}: {
  q: string | undefined;
  total: number;
  keep: Record<string, string | undefined>;
  label: string;
  clearHref: string;
  placeholder?: string;
  /** "Apply" when the form also carries filters. */
  submitLabel?: string;
  /** Extra filter controls shown before the button. */
  children?: ReactNode;
}) {
  return (
    <>
      <form method="get" role="search" aria-label={label} className="mt-5 flex flex-wrap gap-3">
        {Object.entries(keep).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
        <label className="relative min-w-0 flex-1 basis-64">
          <span className="sr-only">{label}</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder={placeholder}
            className={cn(inputClass, "pl-9")}
          />
        </label>
        {children}
        <button type="submit" className={buttonClass.outline}>
          {submitLabel}
        </button>
      </form>
      {q && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            {total} {total === 1 ? "result" : "results"} for “{q}”
          </span>
          <Link href={clearHref} className="inline-flex items-center gap-1 text-primary hover:underline">
            <X aria-hidden className="size-4" />
            Clear search
          </Link>
        </p>
      )}
    </>
  );
}

/** A link whose ::after covers its whole row or card, so anywhere is clickable; the
 *  focus ring is drawn on that overlay so keyboard users see the whole row. */
export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
    >
      {children}
    </Link>
  );
}

/** Call / WhatsApp / Email, with the reference already in the greeting or subject. */
export function ContactActions({
  mobile,
  email,
  name,
  refNo,
  subject = "request",
}: {
  mobile: string;
  email: string | null;
  name: string;
  refNo: string;
  /** What the reference is, in the greeting: "about your order PITL-…". */
  subject?: "request" | "enquiry" | "order";
}) {
  const digits = phoneDigits(mobile);
  const greeting = `Namaste ${name}, this is Pawan International Trade and Logistics about your ${subject} ${refNo}.`;
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <a href={`tel:+${digits}`} className={buttonClass.outline}>
        <Phone aria-hidden className="size-4" strokeWidth={1.75} />
        Call
      </a>
      <a
        href={`https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClass.outline}
      >
        <MessageCircle aria-hidden className="size-4 text-whatsapp" strokeWidth={1.75} />
        WhatsApp
      </a>
      {email && (
        <a href={`mailto:${email}?subject=${encodeURIComponent(`Your request ${refNo}`)}`} className={buttonClass.outline}>
          <Mail aria-hidden className="size-4" strokeWidth={1.75} />
          Email
        </a>
      )}
    </div>
  );
}

/** Newest first, ending with when the lead came in. */
export function ActivityList({ activity, receivedAt }: { activity: LeadActivity[]; receivedAt: string }) {
  return (
    <ol className="flex flex-col gap-4 text-sm">
      {activity.map((a) => (
        <li key={a.id}>
          <p>
            <span className="font-medium">{a.actor}</span>{" "}
            {a.from && a.to ? (
              <>
                moved it from {LEAD_STATUS_LABELS[a.from]} to <span className="font-medium">{LEAD_STATUS_LABELS[a.to]}</span>
              </>
            ) : (
              "added a note"
            )}
          </p>
          {a.note && <p className="mt-1 rounded-md bg-muted px-3 py-2 leading-relaxed whitespace-pre-wrap">{a.note}</p>}
          <p className="mt-1 text-muted-foreground tabular-nums">{formatDateTime(a.at)}</p>
        </li>
      ))}
      <li>
        <p>Received from the website</p>
        <p className="text-muted-foreground tabular-nums">{formatDateTime(receivedAt)}</p>
      </li>
    </ol>
  );
}

export function Section({ title, flush, children }: { title: string; flush?: boolean; children: ReactNode }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card", flush ? "pt-5" : "p-5")}>
      <h2 className={cn("mb-4 font-semibold", flush && "px-5")}>{title}</h2>
      {children}
    </section>
  );
}

export function Detail({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

export function Missing() {
  return <span className="text-muted-foreground">Not given</span>;
}
