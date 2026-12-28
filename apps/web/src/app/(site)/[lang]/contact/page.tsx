import { Suspense } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { getDictionary, getLocale, type Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { getQuoteProductOptions } from "@/lib/quote";
import { isContactTopic } from "@/lib/validation/contact";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { socialList } from "@/lib/social";
import { SocialLinks } from "@/components/layout/SocialLinks";
import { displayNumber, mainCall, mainWhatsApp } from "@/lib/contact-numbers";
import { ContactForm } from "@/components/contact/ContactForm";
import { Steps } from "@/components/content/PageIntro";
import { PageHero } from "@/components/content/PageHero";
import { PAGE_PHOTOS } from "@/components/content/sitePhotos";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/contact", title: dict.contact.title, description: dict.contact.intro });
}

/** Demo photo until the client sends their own; swap it in sitePhotos.ts. */
const photo = PAGE_PHOTOS.contact;

export default async function ContactPage({ searchParams }: PageProps<"/[lang]/contact">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.contact;

  // Every number from Admin → Settings; the buttons below use the main ones.
  const [numbers, social] = await Promise.all([getContactNumbers(), getSocialLinks()]);
  const phone = mainCall(numbers);
  const whatsapp = whatsappLink(mainWhatsApp(numbers), dict.whatsapp.greeting);
  const mapQuery = encodeURIComponent(site.mapQuery);

  return (
    <>
      <PageHero
        photo={photo}
        breadcrumbs={[{ label: dict.products.home, href: `/${locale}` }, { label: t.title }]}
        eyebrow={dict.about.eyebrow}
        title={t.title}
        intro={t.intro}
      />

      <div className="shell py-10 md:py-14">
      <div className="grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-12">
        <section aria-labelledby="contact-form-title">
          <h2 id="contact-form-title" className="sr-only">
            {t.formTitle}
          </h2>
          <Suspense fallback={<FormSkeleton />}>
            <ContactFormWithParams
              searchParams={searchParams}
              locale={locale}
              dict={dict}
              whatsappNumber={mainWhatsApp(numbers)}
            />
          </Suspense>
        </section>

        <div className="space-y-6">
          <section aria-labelledby="contact-details-title" className="rounded-2xl border border-border bg-card p-6">
            <h2 id="contact-details-title" className="text-xl">
              {t.detailsTitle}
            </h2>
            <dl className="mt-5 space-y-5">
              <DetailRow icon={<MapPin aria-hidden className="size-5" strokeWidth={1.5} />} label={t.addressLabel}>
                <span className="block font-medium">{site.name[locale]}</span>
                {dict.footer.address}
              </DetailRow>
              {numbers.length > 0 && (
                <DetailRow icon={<Phone aria-hidden className="size-5" strokeWidth={1.5} />} label={t.phoneLabel}>
                  <ul className="space-y-3">
                    {numbers.map((n) => {
                      const label = locale === "ne" ? (n.labelNe ?? n.labelEn) : n.labelEn;
                      // With one number the big button below is enough.
                      const chat = numbers.length > 1 && n.whatsapp ? whatsappLink(n.number, dict.whatsapp.greeting) : null;
                      return (
                        <li key={n.number}>
                          {label && <span className="block text-sm text-muted-foreground">{label}</span>}
                          <span className="flex flex-wrap items-baseline gap-x-4">
                            {n.call ? (
                              <a href={`tel:+${n.number}`} className="font-medium hover:text-primary">
                                {displayNumber(n.number)}
                              </a>
                            ) : (
                              <span className="font-medium">{displayNumber(n.number)}</span>
                            )}
                            {chat && (
                              // Padding makes a 44 px tall tap target; the negative margin keeps the row's height.
                              <a
                                href={chat}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="-my-3 py-3 text-sm font-medium text-primary hover:underline"
                              >
                                WhatsApp
                              </a>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </DetailRow>
              )}
              {site.email && (
                <DetailRow icon={<Mail aria-hidden className="size-5" strokeWidth={1.5} />} label={t.emailLabel}>
                  <a href={`mailto:${site.email}`} className="font-medium break-all hover:text-primary">
                    {site.email}
                  </a>
                </DetailRow>
              )}
            </dl>
            {(whatsapp || phone) && (
              <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-5">
                {whatsapp && (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center rounded-full bg-whatsapp px-4 font-semibold text-foreground hover:brightness-95"
                  >
                    {t.whatsappCta}
                  </a>
                )}
                {phone && (
                  <a
                    href={`tel:+${phone}`}
                    className="btn btn-outline"
                  >
                    {t.callCta}
                  </a>
                )}
              </div>
            )}
            {socialList(social).length > 0 && (
              <div className="mt-6 border-t border-border pt-5">
                <h3 className="text-sm font-semibold">
                  {dict.footer.followUs}
                </h3>
                <SocialLinks links={social} label={dict.footer.followUs} className="mt-3" />
              </div>
            )}
          </section>

          <section aria-labelledby="contact-next-title" className="rounded-2xl bg-primary-hover p-6 text-on-primary">
            <h2 id="contact-next-title" className="text-xl">
              {t.nextTitle}
            </h2>
            <div className="mt-6">
              <Steps steps={t.next} tone="dark" />
            </div>
          </section>
        </div>
      </div>

      <section className="mt-12">
        <div className="overflow-hidden rounded-2xl border border-border bg-muted">
          <iframe
            title={t.mapTitle}
            src={`https://www.google.com/maps?q=${mapQuery}&z=13&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="block h-[320px] w-full md:h-[400px]"
          />
        </div>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block py-3 text-sm font-medium text-primary hover:underline"
        >
          {t.openMap}
        </a>
      </section>
    </div>
    </>
  );
}

/**
 * One term and its details. A <dl> group may hold only <dt> and <dd>, so the icon sits
 * inside the <dt>, placed in the left gutter, rather than in a wrapper of its own.
 */
function DetailRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="relative min-h-10 pl-13">
      <dt className="text-sm text-muted-foreground">
        <span className="absolute top-0 left-0 grid size-10 place-items-center rounded-full bg-primary/10 text-primary">{icon}</span>
        {label}
      </dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

/** Reads ?topic=, ?product= and ?from=cart, so links from product pages and the cart open the right form. */
async function ContactFormWithParams({
  searchParams,
  locale,
  dict,
  whatsappNumber,
}: {
  searchParams: PageProps<"/[lang]/contact">["searchParams"];
  locale: Locale;
  dict: Dictionary;
  whatsappNumber: string | null;
}) {
  const [params, options] = await Promise.all([searchParams, getQuoteProductOptions(locale)]);
  const slug = typeof params.product === "string" ? params.product : undefined;
  const product = slug ? options.find((o) => o.slug === slug) : undefined;
  const fromCart = params.from === "cart";
  const topic = isContactTopic(params.topic) ? params.topic : product || fromCart ? "buying" : "other";
  const t = dict.contact;

  return (
    <ContactForm
      labels={t}
      options={options}
      initialTopic={topic}
      initialMessage={product ? `${t.prefillIntro}\n- ${product.name} (${product.unit})\n` : undefined}
      fromCart={fromCart}
      whatsappNumber={whatsappNumber}
    />
  );
}

function FormSkeleton() {
  return (
    <div aria-hidden className="animate-pulse space-y-5">
      <div className="h-4 w-56 rounded bg-muted" />
      <div className="surface grid gap-5 p-5 sm:grid-cols-2 md:p-7">
        <div className="h-12 rounded-md bg-muted sm:col-span-2" />
        <div className="h-12 rounded-md bg-muted" />
        <div className="h-12 rounded-md bg-muted" />
        <div className="h-12 rounded-md bg-muted sm:col-span-2" />
        <div className="h-32 rounded-md bg-muted sm:col-span-2" />
      </div>
    </div>
  );
}
