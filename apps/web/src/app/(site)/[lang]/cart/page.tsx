import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { CartView } from "@/components/cart/CartView";
import { privatePage } from "@/lib/seo";
import { CheckoutSteps } from "@/components/cart/CheckoutSteps";
import { site } from "@/config/site";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";

export async function generateMetadata() {
  const dict = await getDictionary();
  return { title: dict.cart.title, ...privatePage };
}

export default async function CartPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const p = dict.products;
  const whatsappNumber = mainWhatsApp(await getContactNumbers());

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{dict.cart.title}</h1>
        <CheckoutSteps steps={dict.cart.steps} current={0} label={dict.cart.stepsLabel} />
      </div>
      <CartView
        locale={locale}
        firmName={site.name[locale]}
        address={dict.footer.address}
        whatsappNumber={whatsappNumber}
        labels={{
          ...dict.cart,
          per: p.per,
          decrease: p.decrease,
          increase: p.increase,
          quantity: p.quantity,
        }}
      />
    </div>
  );
}
