import Link from "next/link";
import { SearchX } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";

/**
 * Shown, inside the site's header and footer, when a page calls notFound() (an unknown
 * product, category or order link) or the address matches no page ([...rest]).
 * Next.js marks it noindex and, before streaming starts, sends a 404 status.
 */
export default async function NotFound() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.notFound;

  return (
    <div className="shell py-12 md:py-20">
      {/* not-found files cannot export metadata; React hoists this into <head>. */}
      <title>{`${t.title} | ${dict.meta.title}`}</title>
      <div className="mx-auto flex max-w-xl flex-col items-center rounded-2xl border border-border bg-card px-6 py-10 text-center md:px-10 md:py-14">
        <span className="icon-well size-14">
          <SearchX aria-hidden className="size-7" strokeWidth={1.75} />
        </span>
        <p className="mt-5 text-sm font-semibold tracking-wide text-muted-foreground">404</p>
        <h1 className="mt-1 text-3xl leading-tight text-balance md:text-4xl">{t.title}</h1>
        <p className="mt-3 text-muted-foreground">{t.text}</p>
        <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link href={`/${locale}/products`} className="btn btn-primary">
            {t.products}
          </Link>
          <Link href={`/${locale}`} className="btn btn-outline">
            {t.home}
          </Link>
        </div>
      </div>
    </div>
  );
}
