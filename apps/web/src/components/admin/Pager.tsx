import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClass } from "@/components/admin/form";
import { cn } from "@/lib/utils";

/** Previous/next paging for admin lists, with the range being shown. Hidden for a single page. */
export function Pager({
  page,
  pageCount,
  pageSize,
  shown,
  total,
  href,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  /** Rows on this page. */
  shown: number;
  total: number;
  href: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  const first = (page - 1) * pageSize + 1;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4 text-sm">
      <p className="text-muted-foreground tabular-nums">
        Showing {first}–{first + shown - 1} of {total}
      </p>
      <div className="flex gap-2">
        <Step href={page > 1 ? href(page - 1) : null} rel="prev" label="Previous page">
          <ChevronLeft aria-hidden className="size-4" />
          Previous
        </Step>
        <Step href={page < pageCount ? href(page + 1) : null} rel="next" label="Next page">
          Next
          <ChevronRight aria-hidden className="size-4" />
        </Step>
      </div>
    </nav>
  );
}

function Step({ href, rel, label, children }: { href: string | null; rel: string; label: string; children: ReactNode }) {
  const className = cn(buttonClass.outline, "h-10 px-3 text-sm");
  return href ? (
    <Link href={href} rel={rel} aria-label={label} className={className}>
      {children}
    </Link>
  ) : (
    <span aria-disabled="true" className={cn(className, "pointer-events-none opacity-40")}>
      {children}
    </span>
  );
}
