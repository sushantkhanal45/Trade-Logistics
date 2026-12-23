import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { socialList } from "@/lib/social";
import { SocialLinks } from "@/components/layout/SocialLinks";
import { displayNumber, mainCall, mainWhatsApp } from "@/lib/contact-numbers";
import { ContactForm } from "@/components/contact/ContactForm";
import { PageIntro } from "@/components/content/PageIntro";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata() {
  const dict = await getDictionary();
  return pageMetadata({ path: "/contact", title: dict.contact.title, description: dict.contact.intro });
}

export default async function ContactPage() {
  const locale = await getLocale();
  const dict = await getDictionary();
  const t = dict.contact;

  // Every number from Admin → Settings; the buttons below use the main ones.
  const [numbers, social] = await Promise.all([getContactNumbers(), getSocialLinks()]);
  const phone = mainCall(numbers);
  const whatsapp = whatsappLink(mainWhatsApp(numbers), dict.whatsapp.greeting);
  const mapQuery = encodeURIComponent(site.mapQuery);

  return (
    <div className="shell py-6 md:py-12">
      <PageIntro title={t.title} intro={t.intro} />

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-12">
        <section aria-labelledby="contact-form-title" className="rounded-2xl border border-border bg-card p-6 md:p-8">
          <h2 id="contact-form-title" className="mb-2 text-2xl">
            {t.formTitle}
          </h2>
          <ContactForm labels={t} />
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
                              <a href={chat} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">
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

          <section aria-labelledby="contact-quote-title" className="rounded-2xl bg-primary-hover p-6 text-on-primary">
            <h2 id="contact-quote-title" className="text-xl">
              {t.quoteTitle}
            </h2>
            <p className="mt-2 text-sm text-white/80">{t.quoteText}</p>
            <Link
              href={`/${locale}/quote`}
              className="mt-5 inline-flex h-11 items-center rounded-full bg-card px-5 font-semibold text-primary transition-colors duration-200 hover:bg-muted"
            >
              {t.quoteCta}
            </Link>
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
  );
}

function DetailRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">{icon}</span>
      <div>
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="mt-0.5">{children}</dd>
      </div>
    </div>
  );
}
