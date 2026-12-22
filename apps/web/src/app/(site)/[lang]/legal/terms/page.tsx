import { getDictionary } from "@/i18n/dictionaries";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/legal/terms", title: dict.legal.terms.title });
}

/** Sale, cancellation and refund terms are TBD (client or legal to supply), so none are stated. */
export default async function TermsPage() {
  const dict = await getDictionary();
  const t = dict.legal.terms;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{t.title}</h1>
      <p className="mt-6 max-w-prose text-muted-foreground">{t.pending}</p>
    </div>
  );
}
