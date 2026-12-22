import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getProduct, getProductParams } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductGallery } from "@/components/product/ProductGallery";
import { PriceTag } from "@/components/product/PriceTag";
import { AddToCart } from "@/components/cart/AddToCart";
import { pageMetadata, snippet } from "@/lib/seo";

type Props = PageProps<"/[lang]/products/[category]/[slug]">;

export async function generateStaticParams() {
  const params = await getProductParams();
  // Cache Components needs at least one param to build. With an empty database,
  // a placeholder is used; getProduct finds nothing and the page 404s.
  return params.length > 0 ? params : [{ category: "grocery", slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: Props) {
  const { category, slug } = await params;
  const product = await getProduct(category, slug, await getLocale());
  if (!product) return {};
  const photo = product.photos[0];
  return pageMetadata({
    path: `/products/${category}/${slug}`,
    title: product.name,
    description: product.description ? snippet(product.description) : undefined,
    // A product with a photo shares the photo; one without falls back to the site card.
    image: photo && { url: photo.url, width: photo.width, height: photo.height, alt: product.name },
  });
}

export default function ProductPage({ params }: Props) {
  // Products added after a build are rendered on request, so the body streams in behind a skeleton.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16" aria-busy="true">
      <div className="h-4 w-48 rounded bg-muted" />
      <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="aspect-square rounded-lg bg-muted" />
        <div className="space-y-4">
          <div className="h-9 w-3/4 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-10 w-40 rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}

async function ProductContent({ params }: { params: Props["params"] }) {
  const { category, slug } = await params;
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.products;
  const [product, numbers] = await Promise.all([getProduct(category, slug, locale), getContactNumbers()]);
  if (!product) notFound();

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const pageUrl = `${siteUrl}/${locale}/products/${category}/${slug}`;
  // PRD FR-04: pre-filled WhatsApp message with product name and page URL.
  const waHref = whatsappLink(
    mainWhatsApp(numbers),
    t.whatsappMessage
      .replace("{name}", product.name)
      .replace("{unit}", product.unit)
      .replace("{url}", pageUrl),
  );
  const quoteHref = `/${locale}/quote?product=${encodeURIComponent(product.slug)}`;

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <Breadcrumbs
        items={[
          { label: t.title, href: `/${locale}/products` },
          { label: product.categoryName, href: `/${locale}/products/${category}` },
          { label: product.name },
        ]}
      />

      <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
        <ProductGallery photos={product.photos} name={product.name} categoryIcon={product.categoryIcon} />

        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{product.name}</h1>
          {product.description && <p className="mt-4 text-muted-foreground">{product.description}</p>}

          <div className="mt-6 border-y border-border py-6">
            <PriceTag
              price={product.price}
              unit={product.unit}
              locale={locale}
              size="lg"
              labels={{ estimated: t.estimatedPrice, askForPrice: t.askForPrice, per: t.per }}
            />
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted-foreground">{t.unit}</dt>
              <dd>{product.unit}</dd>
              {product.minQty && (
                <>
                  <dt className="text-muted-foreground">{t.minOrder}</dt>
                  <dd>
                    {formatNumber(product.minQty, locale)} × {product.unit}
                  </dd>
                </>
              )}
            </dl>
            {!product.inStock && (
              <p className="mt-4 inline-block rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground">
                {t.outOfStock}
              </p>
            )}
          </div>

          <div className="mt-6 space-y-4">
            {product.cartAllowed ? (
              <AddToCart
                productId={product.id}
                minQty={Math.max(1, Math.ceil(product.minQty ?? 1))}
                cartHref={`/${locale}/cart`}
                labels={{
                  add: t.add,
                  added: t.added,
                  viewCart: t.viewCart,
                  decrease: t.decrease,
                  increase: t.increase,
                  quantity: t.quantity,
                }}
              />
            ) : (
              <p className="text-muted-foreground">{t.notInCart}</p>
            )}

            <div className="flex flex-wrap gap-3">
              <Link
                href={quoteHref}
                className="inline-flex h-11 items-center rounded-md border border-border bg-card px-5 font-semibold transition-colors duration-200 hover:bg-muted"
              >
                {t.requestQuote}
              </Link>
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-card px-5 font-semibold transition-colors duration-200 hover:bg-muted"
                >
                  <MessageCircle aria-hidden className="size-4 text-whatsapp" strokeWidth={2} />
                  {t.askOnWhatsApp}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
