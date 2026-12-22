import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { countryOptions } from "@/lib/countries";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { privatePage } from "@/lib/seo";
import { CheckoutSteps } from "@/components/cart/CheckoutSteps";

export async function generateMetadata() {
  const dict = await getDictionary();
  return { title: dict.checkout.title, ...privatePage };
}

/** FR-13 guest checkout and FR-19 international orders. The cart lives in the browser. */
export default async function CheckoutPage() {
  const locale = await getLocale();
  const dict = await getDictionary();

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{dict.checkout.title}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{dict.checkout.intro}</p>
        </div>
        <CheckoutSteps steps={dict.cart.steps} current={1} label={dict.cart.stepsLabel} />
      </div>
      <CheckoutForm
        locale={locale}
        countries={countryOptions(locale)}
        inrRate={site.inrRate}
        labels={dict.checkout}
      />
    </div>
  );
}
