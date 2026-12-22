import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Check, FileText, Globe2, MessageCircle } from "lucide-react";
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
import { CategoryIcon } from "@/components/product/CategoryIcon";
import { cn } from "@/lib/utils";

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
    <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6 md:py-12" aria-busy="true">
      <div className="h-4 w-64 rounded bg-muted" />
      <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="aspect-square animate-pulse rounded-xl bg-muted lg:col-span-7" />
        <div className="space-y-4 lg:col-span-5">
          <div className="h-6 w-32 rounded-full bg-muted" />
          <div className="h-10 w-3/4 rounded bg-muted" />
          <div className="h-40 rounded-xl bg-muted" />
          <div className="h-12 w-full rounded bg-muted" />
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

  const secondaryButton =
    "inline-flex h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-5 font-semibold sm:flex-1 transition-colors duration-200 hover:border-primary hover:text-primary";

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 md:px-6 md:py-12">
      <Breadcrumbs
        items={[
          { label: t.home, href: `/${locale}` },
          { label: t.title, href: `/${locale}/products` },
          { label: product.categoryName, href: `/${locale}/products/${category}` },
          { label: product.name },
        ]}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:gap-x-12 lg:gap-y-10">
        {/* Photos */}
        <div className="lg:col-span-7 lg:row-start-1">
          <ProductGallery
            photos={product.photos}
            name={product.name}
            categoryIcon={product.categoryIcon}
            labels={{ previous: t.previousPhoto, next: t.nextPhoto }}
          />
        </div>

        {/* Buying panel: stays in view beside the photos on wide screens. */}
        <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-24">
            <Link
              href={`/${locale}/products/${category}`}
              className="inline-flex min-h-9 items-center gap-2 rounded-full bg-primary/10 px-3 text-sm font-medium text-primary transition-colors duration-200 hover:bg-primary/15"
            >
              <CategoryIcon name={product.categoryIcon} className="size-4" />
              {product.categoryName}
            </Link>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-4xl">{product.name}</h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="inline-flex items-center gap-2 font-medium">
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", product.inStock ? "bg-primary" : "bg-muted-foreground")}
                />
                {product.inStock ? t.inStock : t.outOfStock}
              </span>
              {product.exportAllowed && (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Globe2 aria-hidden className="size-4 text-primary" strokeWidth={1.75} />
                  {t.availableForExport}
                </span>
              )}
            </div>

            <div className="mt-6 rounded-xl border border-border bg-card p-5 md:p-6">
              <PriceTag
                price={product.price}
                unit={product.unit}
                locale={locale}
                size="lg"
                labels={{ estimated: t.estimatedPrice, askForPrice: t.askForPrice, per: t.per }}
              />
              {product.price !== null && <p className="mt-2 text-sm text-muted-foreground">{t.estimateNote}</p>}

              <dl className="mt-5 divide-y divide-border border-t border-border text-sm">
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-muted-foreground">{t.unit}</dt>
                  <dd className="font-medium">{product.unit}</dd>
                </div>
                {product.minQty && (
                  <div className="flex justify-between gap-4 py-3">
                    <dt className="text-muted-foreground">{t.minOrder}</dt>
                    <dd className="font-medium">
                      {formatNumber(product.minQty, locale)} × {product.unit}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-2">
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
                  <p className="mb-4 rounded-lg bg-muted p-4 text-sm text-muted-foreground">{t.notInCart}</p>
                )}
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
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

            <ul className="mt-5 space-y-2.5 text-sm text-muted-foreground">
              {t.assurances.map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2} />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Description: under the photos on wide screens, after the buying panel on phones. */}
        {product.description && (
          <section className="border-t border-border pt-8 lg:col-span-7 lg:row-start-2">
            <h2 className="text-xl font-semibold">{t.aboutProduct}</h2>
            <p className="mt-3 max-w-prose whitespace-pre-line leading-relaxed text-muted-foreground">{product.description}</p>
          </section>
        )}
      </div>
    </div>
  );
}
