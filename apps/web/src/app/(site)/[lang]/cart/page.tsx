import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { CartView } from "@/components/cart/CartView";
import { privatePage } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return { title: dict.cart.title, ...privatePage };
}

export default async function CartPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const p = dict.products;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{dict.cart.title}</h1>
      <CartView
        locale={locale}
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
