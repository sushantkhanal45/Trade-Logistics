import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";

/** Quote prompt at the end of product pages, leading to the quote form. */
export function QuoteBanner({ href, title, text, cta }: { href: string; title: string; text: string; cta: string }) {
  return (
    <aside aria-label={title} className="relative isolate flex flex-col gap-6 overflow-hidden rounded-xl bg-primary-hover p-6 text-on-primary sm:flex-row sm:items-center sm:justify-between md:p-10">
      {/* A quiet ring in the corner so the panel isn't a flat block of colour. */}
      <span
        aria-hidden
        className="absolute -right-16 -top-20 -z-10 size-64 rounded-full border-[28px] border-white/5 md:size-80"
      />
      <div className="flex gap-4 md:gap-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15">
          <FileText aria-hidden className="size-6" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="text-xl font-semibold md:text-2xl">{title}</h2>
          <p className="mt-1.5 max-w-xl text-white/85">{text}</p>
        </div>
      </div>
      <Link
        href={href}
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-card px-6 font-semibold text-primary-hover transition-colors duration-200 hover:bg-muted"
      >
        {cta}
        <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
      </Link>
    </aside>
  );
}
