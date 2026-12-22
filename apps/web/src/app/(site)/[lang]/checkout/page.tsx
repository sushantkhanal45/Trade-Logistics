import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { countryOptions } from "@/lib/countries";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { privatePage } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return { title: dict.checkout.title, ...privatePage };
}

/** FR-13 guest checkout and FR-19 international orders. The cart lives in the browser. */
export default async function CheckoutPage() {
  const locale = await getLocale();
  const dict = await getDictionary();

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{dict.checkout.title}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{dict.checkout.intro}</p>
      <CheckoutForm
        locale={locale}
        countries={countryOptions(locale)}
        inrRate={site.inrRate}
        labels={dict.checkout}
      />
    </div>
  );
}
