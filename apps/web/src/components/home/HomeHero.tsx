import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { HeroHighway, type HeroLoad } from "./HeroHighway";

/**
 * Home cover: what the firm supplies and from where, the two ways to buy, and a container
 * truck carrying each product category in turn. Under the road, the facts a first-time buyer
 * checks (no account, who is paid, bulk prices, the firm's registration). The text is rendered
 * on the server; only the scene around it runs in the browser.
 */
export function HomeHero({
  locale,
  t,
  registration,
  loads,
}: {
  locale: Locale;
  t: Dictionary["home"];
  /** e.g. "Registration no. 54879/083/084/2083/08/15". */
  registration: string;
  /** Product categories to put on the truck, in display order. */
  loads: HeroLoad[];
}) {
  // First sentence (ends with "." or the Devanagari "।"), and the rest.
  const cut = t.heroText.search(/[.।]\s/);
  const lead = cut === -1 ? t.heroText : t.heroText.slice(0, cut + 1);
  const rest = cut === -1 ? "" : t.heroText.slice(cut + 2);

  return (
    <section aria-labelledby="home-hero-title">
      <HeroHighway
        loads={loads}
        labels={{ onTruck: t.heroOnTruck, pick: t.heroPick, pause: t.heroPause, play: t.heroPlay }}
        footer={
          <ul className="shell flex flex-col gap-x-8 gap-y-1.5 py-4 text-sm text-white/90 sm:flex-row sm:flex-wrap lg:min-h-14 lg:items-center lg:py-2">
            {t.heroPoints.map((point) => (
              <li key={point} className="flex items-center gap-2">
                <Check aria-hidden className="size-4 shrink-0 text-gold" strokeWidth={2.5} />
                {point}
              </li>
            ))}
            <li className="flex items-center gap-2 pr-14 sm:pr-0">
              <ShieldCheck aria-hidden className="size-4 shrink-0 text-gold" strokeWidth={2} />
              {registration}
            </li>
          </ul>
        }
      >
        <div className="shell pt-6 sm:pt-12 lg:pt-10">
          <h1 id="home-hero-title" className="heading-highway max-w-[46rem]">
            {/* Keeps "cross-border" on one line. */}
            {t.heroTitle.split(/(\S+-\S+)/).map((part, i) =>
              i % 2 ? (
                <span key={i} className="whitespace-nowrap">
                  {part}
                </span>
              ) : (
                part
              ),
            )}
          </h1>
          {/* Phones show the first sentence only, so the truck fits on the first screen. */}
          <p className="mt-3 max-w-[34rem] text-base leading-relaxed font-medium sm:mt-4 lg:max-w-[min(34rem,42vw)] xl:text-lg">
            {lead}
            {rest && <span className="max-sm:hidden"> {rest}</span>}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:mt-6 sm:flex sm:flex-wrap sm:gap-3">
            <Link href={`/${locale}/products`} className="btn btn-primary btn-lg max-sm:px-3 max-sm:text-[15px]">
              {t.browse}
              <ArrowRight aria-hidden className="size-4 max-sm:hidden" strokeWidth={2} />
            </Link>
            <Link
              href={`/${locale}/contact?topic=buying`}
              className="btn btn-lg border-2 border-primary-hover hover:bg-primary-hover hover:text-white max-sm:px-3 max-sm:text-[15px]"
            >
              {t.requestQuote}
            </Link>
          </div>
        </div>
      </HeroHighway>
    </section>
  );
}
