import Link from "next/link";
import { FileText, Layers, Mail, MapPin, MessageCircle, Phone, UserRound, type LucideIcon } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { site } from "@/config/site";
import { whatsappLink } from "@/lib/whatsapp";
import { displayNumber, mainCall, mainWhatsApp, type ContactNumber } from "@/lib/contact-numbers";
import type { SocialLinks as Links } from "@/lib/social";
import { Logo } from "./Logo";
import { SocialLinks } from "./SocialLinks";
import { WhatsAppIcon } from "./WhatsAppIcon";

/** One icon per "why buy from us" point, in dictionary order. */
const whyIcons: LucideIcon[] = [Layers, FileText, UserRound, MapPin];

const linkClass =
  "inline-flex min-h-11 min-w-6 items-center text-muted-foreground transition-colors duration-200 hover:text-foreground md:min-h-9";

/** `numbers` and `social` come from Admin → Settings (loaded once in the site layout). */
export function Footer({
  locale,
  dict,
  numbers,
  social,
}: {
  locale: Locale;
  dict: Dictionary;
  numbers: ContactNumber[];
  social: Links;
}) {
  const columns = [
    {
      title: dict.footer.shop,
      links: [
        { href: "/products", label: dict.nav.products },
        { href: "/cart", label: dict.nav.cart },
        { href: "/delivery", label: dict.nav.delivery },
      ],
    },
    {
      title: dict.footer.company,
      links: [
        { href: "/about", label: dict.nav.about },
        { href: "/import-export", label: dict.nav.importExport },
        { href: "/contact", label: dict.nav.contact },
      ],
    },
  ];
  const phone = mainCall(numbers);
  const whatsapp = whatsappLink(mainWhatsApp(numbers), dict.whatsapp.greeting);

  return (
    <footer className="mt-12 md:mt-20 border-t border-border bg-card print:hidden">
      {/* Why buy from us: four short points above the links. */}
      <ul className="shell grid grid-cols-2 gap-x-4 gap-y-6 border-b border-border py-8 sm:gap-x-8 sm:py-10 lg:grid-cols-4">
        {dict.home.why.map((point, i) => {
          const Icon = whyIcons[i] ?? Layers;
          return (
            <li key={point.title} className="flex flex-col items-start gap-2.5 sm:flex-row sm:gap-3.5">
              <span className="icon-well size-9 sm:size-11">
                <Icon aria-hidden className="size-4 sm:size-5" strokeWidth={1.75} />
              </span>
              <span>
                <span className="block text-sm font-semibold sm:text-base">{point.title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted-foreground sm:text-sm sm:leading-normal">{point.text}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="shell grid grid-cols-2 gap-x-6 gap-y-8 py-10 sm:gap-10 md:py-14 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr] lg:gap-12">
        <div className="col-span-2 lg:col-span-1">
          <Link href={`/${locale}`} aria-label={site.name[locale]} className="inline-flex min-h-11 items-center rounded-md">
            <Logo name={site.name[locale]} />
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">{dict.footer.about}</p>
          {/* FR-08: the firm certificate requires the registration number on signage. */}
          <p className="mt-4 text-sm text-muted-foreground">
            {dict.about.registrationNo} <span className="text-foreground">{site.firmRegistration}</span>
            {site.showPan && (
              <>
                {" · "}PAN <span className="text-foreground">{site.pan}</span>
              </>
            )}
          </p>
          <SocialLinks links={social} label={dict.footer.followUs} className="mt-5" />
        </div>

        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-semibold">{col.title}</h2>
            <ul className="mt-2 text-sm md:mt-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={`/${locale}${l.href}`} className={linkClass}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="col-span-2 sm:col-span-1">
          <h2 className="text-sm font-semibold">{dict.footer.getInTouch}</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground md:mt-3">
            <li className="flex items-start gap-2.5 py-2">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
              <span>{dict.footer.address}</span>
            </li>
            {/* Phone, WhatsApp and email appear only once the client supplies them (PRD: TBD). */}
            {phone && (
              <li className="hidden sm:block">
                <a href={`tel:+${phone}`} className={`${linkClass} gap-2.5`}>
                  <Phone aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
                  <span className="tabular-nums">{displayNumber(phone)}</span>
                </a>
              </li>
            )}
            {whatsapp && (
              <li className="hidden sm:block">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${linkClass} gap-2.5`}>
                  <MessageCircle aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
                  {dict.whatsapp.label}
                </a>
              </li>
            )}
            {site.email && (
              <li>
                <a href={`mailto:${site.email}`} className={`${linkClass} gap-2.5 break-all`}>
                  <Mail aria-hidden className="size-4 shrink-0" strokeWidth={1.5} />
                  {site.email}
                </a>
              </li>
            )}
          </ul>
          {/* Phones: call and WhatsApp as two big buttons. */}
          {(phone || whatsapp) && (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:hidden">
              {phone && (
                <a href={`tel:+${phone}`} className="btn btn-outline btn-sm h-11 gap-2">
                  <Phone aria-hidden className="size-4 shrink-0" strokeWidth={2} />
                  {dict.whatsapp.call}
                </a>
              )}
              {whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={dict.whatsapp.label}
                  className="btn btn-sm h-11 gap-2 bg-whatsapp text-primary-hover hover:brightness-95"
                >
                  <WhatsAppIcon className="size-4 shrink-0" />
                  WhatsApp
                </a>
              )}
            </div>
          )}
          {/* The Company column already links to Contact on phones. */}
          <Link href={`/${locale}/contact`} className="btn btn-outline mt-4 hidden text-sm sm:inline-flex">
            {dict.footer.contactPage}
          </Link>
        </div>
      </div>

      {/* Extra bottom room on phones so the floating WhatsApp button never sits on these links. */}
      <div className="border-t border-border bg-muted/60">
        <div className="shell flex flex-col items-center gap-1 pb-24 pt-5 text-center text-xs text-muted-foreground sm:flex-row sm:justify-between sm:gap-2 sm:text-left md:pb-5">
          <p>
            © {site.name[locale]}. {dict.footer.rights}
          </p>
          <ul className="flex gap-5">
            <li>
              <Link href={`/${locale}/legal/privacy`} className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-6">
                {dict.footer.privacy}
              </Link>
            </li>
            <li>
              <Link href={`/${locale}/legal/terms`} className="inline-flex min-h-11 items-center hover:text-foreground sm:min-h-6">
                {dict.footer.terms}
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
