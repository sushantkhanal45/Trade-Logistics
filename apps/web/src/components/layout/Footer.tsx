import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { site } from "@/config/site";

export function Footer({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-24 border-t border-border bg-card print:hidden">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-12 md:grid-cols-[2fr_1fr] md:px-6">
        <div className="space-y-3">
          <p className="font-semibold">{site.name[locale]}</p>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
            {dict.footer.address}
          </p>
          <p className="text-sm text-muted-foreground">
            {dict.about.registrationNo} {site.firmRegistration}
            {site.showPan && (
              <>
                {" · "}PAN {site.pan}
              </>
            )}
          </p>
        </div>
        <nav aria-label="Footer" className="-my-3 flex flex-wrap gap-x-5 text-sm md:justify-end lg:my-0 lg:gap-x-6 lg:gap-y-2">
          {[
            { href: "/about", label: dict.nav.about },
            { href: "/products", label: dict.nav.products },
            { href: "/import-export", label: dict.nav.importExport },
            { href: "/delivery", label: dict.nav.delivery },
            { href: "/contact", label: dict.nav.contact },
            { href: "/legal/privacy", label: dict.footer.privacy },
            { href: "/legal/terms", label: dict.footer.terms },
          ].map((l) => (
            <Link key={l.href} href={`/${locale}${l.href}`} className="inline-flex min-h-11 items-center text-muted-foreground hover:text-foreground lg:min-h-0"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-[1200px] px-4 pt-5 pb-24 text-xs text-muted-foreground md:px-6 md:pb-5">
          © {site.name[locale]}. {dict.footer.rights}
        </p>
      </div>
    </footer>
  );
}
