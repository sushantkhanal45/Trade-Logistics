import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";

/** "Can't find what you need?" prompt at the end of product lists, leading to the quote form. */
export function QuoteBanner({ href, title, text, cta }: { href: string; title: string; text: string; cta: string }) {
  return (
    <aside className="flex flex-col gap-5 rounded-2xl bg-sand p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
      <div className="flex gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-card text-brass-deep">
          <FileText aria-hidden className="size-6" strokeWidth={1.75} />
        </span>
        <div>
          <h2 className="text-lg">{title}</h2>
          <p className="mt-1 max-w-xl text-muted-foreground">{text}</p>
        </div>
      </div>
      <Link
        href={href}
        className="btn btn-primary btn-lg shrink-0"
      >
        {cta}
        <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
      </Link>
    </aside>
  );
}
