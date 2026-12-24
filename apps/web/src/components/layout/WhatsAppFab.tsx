import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { whatsappLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./WhatsAppIcon";

/**
 * Floating WhatsApp button on every page (PRD FR-04, confirmed by client).
 * Until the business number is configured it links to the contact page.
 */
export function WhatsAppFab({
  locale,
  number,
  label,
  greeting,
}: {
  locale: Locale;
  /** The main WhatsApp number from Admin → Settings, or null while none is set. */
  number: string | null;
  label: string;
  greeting: string;
}) {
  const href = whatsappLink(number, greeting);
  const className =
    "fixed bottom-5 right-5 z-50 grid print:hidden size-14 place-items-center rounded-full bg-whatsapp text-white shadow-lg shadow-black/10 transition-transform duration-200 hover:scale-105 focus-visible:outline-offset-4 md:bottom-8 md:right-8";

  const icon = <WhatsAppIcon className="size-7" />;

  if (!href) {
    return (
      <Link href={`/${locale}/contact`} aria-label={label} className={className}>
        {icon}
      </Link>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>
      {icon}
    </a>
  );
}
