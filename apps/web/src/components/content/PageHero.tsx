import Image from "next/image";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import type { HomePhoto } from "@/components/home/heroSlides";
import { cn } from "@/lib/utils";

/**
 * Banner at the top of each menu page (Products, Import & Export, About, Contact).
 *
 * - Laptops and up: deep green on the left with the text; the photo fills the right side
 *   behind a slanted edge traced by a brass line.
 * - Phones and tablets: the photo sits behind a dark green wash so white text stays readable.
 *
 * Shorter than the home cover, so the page content starts on the first screen.
 */
export function PageHero({
  photo,
  caption,
  breadcrumbs,
  eyebrow,
  title,
  intro,
  children,
}: {
  photo: HomePhoto;
  /** What the photo shows and its credit, e.g. "Goods trucks, Nepal · Photo: …"; left out for the client's own photos. */
  caption?: string;
  breadcrumbs: { label: string; href?: string }[];
  eyebrow?: ReactNode;
  title: string;
  intro?: string;
  /** Buttons or a search box under the intro. */
  children?: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-primary-hover text-on-primary">
      {/* Faint dot grid on the green side (laptops and up; the photo covers it on smaller screens). */}
      <span
        aria-hidden
        className="absolute inset-0 -z-30 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] bg-size-[18px_18px]"
      />
      {/* Photo: full width under a wash on small screens; the right side, slanted, from lg. */}
      <div className="absolute inset-0 -z-20 lg:left-[46%] lg:[clip-path:polygon(14%_0,100%_0,100%_100%,0_100%)]">
        <Image src={photo.src} alt="" fill preload sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
        <span
          aria-hidden
          className="absolute inset-0 bg-linear-to-r from-primary-hover/95 via-primary-hover/85 to-primary-hover/70 lg:from-primary-hover/45 lg:via-transparent lg:to-transparent"
        />
      </div>
      {/* Brass line along the slanted edge: corner to corner of a box exactly as wide as the slant. */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-[46%] -z-10 hidden w-[7.56%] bg-[linear-gradient(to_bottom_right,transparent_calc(50%_-_1px),var(--color-brass)_calc(50%_-_1px),var(--color-brass)_calc(50%_+_1px),transparent_calc(50%_+_1px))] lg:block"
      />

      <div className="shell flex min-h-[15rem] flex-col justify-center pt-7 pb-14 sm:pb-12 md:min-h-[17rem] lg:min-h-[19rem] lg:py-12">
        {/* From lg the text stays left of the photo, whatever the screen width. */}
        <div className="max-w-2xl lg:max-w-[min(40rem,calc(46vw_-_4rem_-_max(0px,(100vw_-_90rem)/2)))]">
          <div className="[&_a]:text-white/75 [&_a:hover]:text-white [&_li]:text-white/75 [&_span[aria-current]]:text-white">
            <Breadcrumbs items={breadcrumbs} />
          </div>
          {eyebrow && (
            <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-brass-light ring-1 ring-white/15">
              <span aria-hidden className="size-1.5 rounded-full bg-brass-light" />
              {eyebrow}
            </p>
          )}
          <h1 className={cn("heading-page xl:text-5xl", eyebrow ? "mt-3" : "mt-5")}>{title}</h1>
          {intro && <p className="mt-3 max-w-xl leading-relaxed text-white/85 md:text-lg">{intro}</p>}
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>

      {caption && (
        <p className="absolute inset-x-4 bottom-2.5 text-right text-[11px] text-white/70 sm:left-auto sm:right-3">{caption}</p>
      )}
    </section>
  );
}

/** Caption for a demo photo: what it shows and its credit. Empty for the client's own photos. */
export function photoCaption(photo: HomePhoto, slides: Record<string, string>, creditLabel: string): string | undefined {
  return photo.credit ? `${slides[photo.id]} · ${creditLabel}: ${photo.credit}` : undefined;
}
