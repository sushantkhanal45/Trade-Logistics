import type { Metadata } from "next";
import "../../globals.css";
import { jakarta, mukta } from "../../fonts";
import { locales } from "@/i18n/config";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import { siteUrl } from "@/lib/seo";
import { getContactNumbers, getSocialLinks } from "@/lib/contact";
import { mainWhatsApp } from "@/lib/contact-numbers";

export async function generateStaticParams() {
  return locales.map((l) => ({ lang: l }));
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  return {
    title: { default: dict.meta.title, template: `%s | ${dict.meta.title}` },
    description: dict.meta.description,
    // Relative canonical, hreflang and share-image URLs resolve against the live domain.
    metadataBase: siteUrl,
  };
}

export default async function SiteLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const dict = await getDictionary();
  const [numbers, social] = await Promise.all([getContactNumbers(), getSocialLinks()]);
  const whatsappNumber = mainWhatsApp(numbers);

  return (
    <html
      lang={locale}
      className={`${mukta.variable} ${jakarta.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:font-medium focus:shadow-lg"
        >
          {dict.nav.skip}
        </a>
        <Header locale={locale} dict={dict} numbers={numbers} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer locale={locale} dict={dict} numbers={numbers} social={social} />
        {/* In a landmark of its own, so screen readers find it outside the main content. */}
        <aside aria-label={dict.whatsapp.label}>
          <WhatsAppFab locale={locale} number={whatsappNumber} label={dict.whatsapp.label} greeting={dict.whatsapp.greeting} />
        </aside>
      </body>
    </html>
  );
}
