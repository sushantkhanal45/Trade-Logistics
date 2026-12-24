import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { formatNumber } from "@/lib/format";
import { HERO_SLIDES } from "./heroSlides";
import { HeroSlideshow, type CoverSlide } from "./HeroSlideshow";

/**
 * Home cover (Trust & Authority pattern): photos of the Terai and its trade behind what the
 * firm supplies and from where, the two ways to buy, and the facts a first-time buyer checks
 * (no account, who is paid, bulk prices, the firm's registration). The text is rendered on
 * the server; only the slideshow around it runs in the browser.
 */
export function HomeHero({
  locale,
  t,
  registration,
}: {
  locale: Locale;
  t: Dictionary["home"];
  /** e.g. "Registration no. 54879/083/084/2083/08/15". */
  registration: string;
}) {
  const total = formatNumber(HERO_SLIDES.length, locale);
  const slides: CoverSlide[] = HERO_SLIDES.map((photo, i) => ({
    src: photo.src,
    caption: t.slides[photo.id],
    credit: photo.credit,
    href: photo.href && `/${locale}${photo.href}`,
    label: t.slidePhoto
      .replace("{n}", formatNumber(i + 1, locale))
      .replace("{total}", total)
      .replace("{caption}", t.slides[photo.id]),
  }));

  return (
    <section aria-labelledby="home-hero-title">
      <HeroSlideshow
        slides={slides}
        labels={{ controls: t.slideControls, pause: t.slidePause, play: t.slidePlay, credit: t.slideCredit }}
      >
        <div className="shell py-10 sm:py-14 xl:py-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="flex items-center justify-center gap-3 text-sm font-semibold text-brass-light">
              <span aria-hidden className="h-px w-8 bg-brass-light" />
              {t.heroTag}
              <span aria-hidden className="h-px w-8 bg-brass-light" />
            </p>
            <h1 id="home-hero-title" className="heading-hero mx-auto mt-4 max-w-[16ch] text-white sm:mt-5">
              {t.heroTitle}
            </h1>
            <p className="mx-auto mt-4 max-w-[56ch] text-[15px] text-white/85 sm:mt-5 sm:text-lg">{t.heroText}</p>

            <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:justify-center">
              <Link href={`/${locale}/products`} className="btn btn-light btn-lg">
                {t.browse}
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </Link>
              <Link href={`/${locale}/contact?topic=buying`} className="btn btn-glass btn-lg">
                {t.requestQuote}
              </Link>
            </div>

            {/* The facts buyers look for before ordering from a firm they don't know yet. */}
            <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[15px] text-white/90 sm:mt-8 sm:gap-x-6">
              {t.heroPoints.map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <Check aria-hidden className="size-4 shrink-0 text-brass-light" strokeWidth={2.5} />
                  {point}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-center justify-center gap-2 text-sm text-white/70">
              <ShieldCheck aria-hidden className="size-4 shrink-0 text-brass-light" strokeWidth={1.75} />
              {registration}
            </p>
          </div>
        </div>
      </HeroSlideshow>
    </section>
  );
}
