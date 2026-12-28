import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ArrowRight, FileText, Globe2, MessageCircle, QrCode, Truck, UserRound, type LucideIcon } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { getCategoryProducts, getProduct, getProductParams } from "@/lib/catalog";
import { formatQuantity } from "@/lib/format";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductGallery } from "@/components/product/ProductGallery";
import { PriceTag } from "@/components/product/PriceTag";
import { AddToCart } from "@/components/cart/AddToCart";
import { ProductCard, ProductGrid } from "@/components/product/ProductCard";
import { QuoteBanner } from "@/components/product/QuoteBanner";
import { pageMetadata, siteUrl, snippet } from "@/lib/seo";
import { productShareText } from "@/lib/share-text";
import { productJsonLd } from "@/lib/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[lang]/products/[category]/[slug]">;

/** Icons for the three assurance lines in the dictionary, in order: payment, no account, delivery. */
const assuranceIcons: LucideIcon[] = [QrCode, UserRound, Truck];

export async function generateStaticParams() {
  const params = await getProductParams();
  // Cache Components needs at least one param to build. With an empty database,
  // a placeholder is used; getProduct finds nothing and the page 404s.
  return params.length > 0 ? params : [{ category: "grocery", slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: Props) {
  const { category, slug } = await params;
  const locale = await getLocale();
  const product = await getProduct(category, slug, locale);
  // Here, before the page streams, so search engines get a real 404 rather than a 200.
  if (!product) notFound();
  const photo = product.sharePhoto;
  return pageMetadata({
    path: `/products/${category}/${slug}`,
    title: product.name,
    // Price and minimum order first: it's what a buyer looks at in a shared WhatsApp link.
    description: snippet(productShareText(product, locale, (await getDictionary()).products)),
    // A product with a photo shares it, sized for previews; one without uses the site card.
    image: photo ? { ...photo, alt: product.name } : undefined,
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
    <div className="shell py-8 md:py-12" aria-busy="true">
      <div className="h-4 w-64 rounded bg-muted" />
      <div className="mt-6 grid gap-8 md:grid-cols-12 lg:gap-12">
        <div className="aspect-square animate-pulse rounded-xl bg-muted md:col-span-6 lg:col-span-7" />
        <div className="space-y-4 md:col-span-6 lg:col-span-5">
          <div className="h-6 w-32 rounded-full bg-muted" />
          <div className="h-10 w-3/4 rounded bg-muted" />
          <div className="h-40 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
        </div>
        <div className="h-48 rounded-xl bg-muted md:col-span-6 lg:col-span-7" />
      </div>
    </div>
  );
}

async function ProductContent({ params }: { params: Props["params"] }) {
  const { category, slug } = await params;
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.products;
  const [product, categoryPage, numbers] = await Promise.all([
    getProduct(category, slug, locale),
    // First page of the category (same cache as the category page) for "More from …".
    getCategoryProducts(category, locale),
    getContactNumbers(),
  ]);
  if (!product) notFound();
  const related = (categoryPage?.products ?? []).filter((p) => p.id !== product.id).slice(0, 4);

  const pageUrl = new URL(`/${locale}/products/${category}/${slug}`, siteUrl).toString();
  // For search engines; only products ready to order get it (see productJsonLd).
  const productData = productJsonLd({ product, url: pageUrl, origin: siteUrl, locale });
  // PRD FR-04: pre-filled WhatsApp message with product name and page URL.
  const waHref = whatsappLink(
    mainWhatsApp(numbers),
    t.whatsappMessage
      .replace("{name}", product.name)
      .replace("{unit}", product.unit)
      .replace("{url}", pageUrl),
  );
  const quoteHref = `/${locale}/contact?topic=buying&product=${encodeURIComponent(product.slug)}`;
  const categoryHref = `/${locale}/products/${category}`;
  const minOrder = product.minQty ? formatQuantity(product.minQty, product.unit, locale) : null;
  // Latin headings are set tight; Devanagari needs room for vowel signs above and below.
  const headingType = locale === "ne" ? "leading-[1.35]" : "leading-tight tracking-tight";

  const specs: { label: string; value: React.ReactNode }[] = [
    {
      label: t.category,
      value: (
        <Link href={categoryHref} className="inline-flex min-h-6 items-center text-primary underline-offset-4 hover:underline">
          {product.categoryName}
        </Link>
      ),
    },
    { label: t.unit, value: product.unit },
    ...(minOrder ? [{ label: t.minOrder, value: minOrder }] : []),
    { label: t.availability, value: product.inStock ? t.inStock : t.outOfStock },
    { label: t.exportLabel, value: product.exportAllowed ? t.availableForExport : t.exportNo },
    { label: t.pricing, value: product.price !== null ? t.pricingEstimated : t.pricingOnRequest },
  ];

  const secondaryButton =
    "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-5 font-semibold sm:flex-1 md:flex-none xl:flex-1 transition-colors duration-200 hover:border-primary hover:text-primary";

  return (
    <>
      <div className="shell py-8 md:py-12">
        {productData && <JsonLd data={productData} />}
        <Breadcrumbs
          items={[
            { label: t.home, href: `/${locale}` },
            { label: t.title, href: `/${locale}/products` },
            { label: product.categoryName, href: categoryHref },
            { label: product.name },
          ]}
        />

        <div className="mt-6 grid gap-8 md:grid-cols-12 md:gap-x-8 lg:gap-x-12 lg:gap-y-12">
          {/* Photos */}
          <div className="md:col-span-6 md:row-start-1 lg:col-span-7">
            <ProductGallery
              photos={product.photos}
              name={product.name}
              categoryIcon={product.categoryIcon}
              labels={{ previous: t.previousPhoto, next: t.nextPhoto }}
            />
          </div>

          {/* Buying panel: stays in view beside the photos on wide screens. */}
          <div className="md:col-span-6 md:col-start-7 md:row-span-2 md:row-start-1 lg:col-span-5 lg:col-start-8">
            <div className="md:sticky md:top-[calc(var(--header-h,8rem)+1rem)] md:transition-[top] md:duration-200">
              <Link
                href={categoryHref}
                className="inline-flex min-h-9 items-center gap-2 rounded-full bg-primary/10 px-3 text-sm font-medium text-primary transition-colors duration-200 hover:bg-primary/15"
              >
                <CategoryIcon name={product.categoryIcon} className="size-4" />
                {product.categoryName}
              </Link>
              <h1 className={cn("mt-4 text-3xl font-bold text-balance md:text-4xl", headingType)}>{product.name}</h1>

              <ul className="mt-4 flex flex-wrap gap-2 text-sm">
                <li
                  className={cn(
                    "inline-flex min-h-8 items-center gap-2 rounded-full px-3 font-medium ring-1 ring-inset",
                    product.inStock ? "bg-primary/5 text-primary ring-primary/20" : "bg-muted text-muted-foreground ring-border",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("size-2 rounded-full", product.inStock ? "bg-primary" : "bg-muted-foreground")}
                  />
                  {product.inStock ? t.inStock : t.outOfStock}
                </li>
                {product.exportAllowed && (
                  <li className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-card px-3 font-medium text-foreground ring-1 ring-inset ring-border">
                    <Globe2 aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
                    {t.availableForExport}
                  </li>
                )}
              </ul>

              <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card shadow-[0_24px_50px_-32px_rgb(15_23_42/0.35)]">
                <div className="p-5 md:p-6">
                  <PriceTag
                    price={product.price}
                    real={product.realPrice}
                    unit={product.unit}
                    locale={locale}
                    size="lg"
                    labels={{ estimated: t.estimatedPrice, price: t.price, askForPrice: t.askForPrice, per: t.per }}
                  />
                  {product.price !== null && !product.realPrice && <p className="mt-2 text-sm text-muted-foreground">{t.estimateNote}</p>}

                  {/* Key buying facts as two tiles: what one unit is, and the least you can order. */}
                  <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg bg-muted px-3.5 py-3">
                      <dt className="text-muted-foreground">{t.unit}</dt>
                      <dd className="mt-0.5 font-semibold">{product.unit}</dd>
                    </div>
                    <div className="rounded-lg bg-muted px-3.5 py-3">
                      <dt className="text-muted-foreground">{t.minOrder}</dt>
                      <dd className="mt-0.5 font-semibold">{minOrder ?? formatQuantity(1, product.unit, locale)}</dd>
                    </div>
                  </dl>

                  <div className="mt-5">
                    {product.cartAllowed ? (
                      <AddToCart
                        productId={product.id}
                        name={product.name}
                        minQty={Math.max(1, Math.ceil(product.minQty ?? 1))}
                        cartHref={`/${locale}/cart`}
                        labels={{
                          add: t.add,
                          added: t.added,
                          addedToast: t.addedToast,
                          viewCart: t.viewCart,
                          decrease: t.decrease,
                          increase: t.increase,
                          quantity: t.quantity,
                        }}
                      />
                    ) : (
                      <p className="mb-4 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm text-foreground">
                        {t.notInCart}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row md:flex-col xl:flex-row">
                    <Link href={quoteHref} className={secondaryButton}>
                      <FileText aria-hidden className="size-4" strokeWidth={1.75} />
                      {t.requestQuote}
                    </Link>
                    {waHref && (
                      <a href={waHref} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
                        <MessageCircle aria-hidden className="size-4 text-whatsapp" strokeWidth={2} />
                        {t.askOnWhatsApp}
                      </a>
                    )}
                  </div>
                </div>

                {/* How buying works here, attached to the panel rather than trailing under it. */}
                <ul className="divide-y divide-border border-t border-border bg-background/60 text-sm">
                  {t.assurances.map((line, i) => {
                    const Icon = assuranceIcons[i] ?? QrCode;
                    return (
                      <li key={line} className="flex items-center gap-3 px-5 py-3 md:px-6">
                        <Icon aria-hidden className="size-[18px] shrink-0 text-primary" strokeWidth={1.75} />
                        <span className="text-muted-foreground">{line}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>

          {/* Details: under the photos on wide screens, after the buying panel on phones. */}
          <section aria-labelledby="product-details" className="md:col-span-6 md:row-start-2 lg:col-span-7">
            <h2 id="product-details" className={cn("text-2xl font-semibold", headingType)}>
              {t.details}
            </h2>
            <div className="mt-5 grid gap-6 rounded-xl border border-border bg-card p-5 md:p-7">
              <div>
                <h3 className="font-semibold">{t.aboutProduct}</h3>
                <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed text-muted-foreground">
                  {product.description || t.descriptionFallback}
                </p>
              </div>
              <dl className="divide-y divide-border border-t border-border text-sm">
                {specs.map((row) => (
                  <div key={row.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd className="font-medium">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        </div>
      </div>

      {/* ── More from this category ─────────────────────────── */}
      {related.length > 0 && (
        <section aria-labelledby="related" className="border-t border-border bg-card">
          <div className="shell py-14 md:py-20">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <h2 id="related" className={cn("text-2xl font-semibold md:text-3xl", headingType)}>
                {t.relatedTitle.replace("{category}", product.categoryName)}
              </h2>
              <Link
                href={categoryHref}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold text-primary hover:underline"
              >
                {t.viewCategory}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
            </div>
            <div className="mt-8">
              <ProductGrid>
                {related.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} locale={locale} dict={dict} />
                  </li>
                ))}
              </ProductGrid>
            </div>
          </div>
        </section>
      )}

      <div className={cn("shell", related.length > 0 ? "py-14 md:py-16" : "pb-14 md:pb-16")}>
        <QuoteBanner href={quoteHref} title={t.bulkTitle} text={t.bulkText} cta={t.requestQuote} />
      </div>
    </>
  );
}
