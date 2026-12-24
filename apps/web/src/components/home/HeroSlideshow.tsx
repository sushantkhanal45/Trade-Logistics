"use client";

import Image, { type ImageLoaderProps } from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, MapPin, Pause, Play } from "lucide-react";
import imageLoader, { isWikimediaThumb } from "@/lib/image-loader";
import { cn } from "@/lib/utils";

export type CoverSlide = {
  src: string;
  caption: string;
  /** "Author, Wikimedia Commons, CC BY-SA 4.0"; empty for the firm's own photos. */
  credit: string;
  /** Full path the caption opens, if any. */
  href?: string;
  /** Name of the photo's button, e.g. "Photo 2 of 4: Paddy planting in the Terai". */
  label: string;
};

export type CoverLabels = { controls: string; pause: string; play: string; credit: string };

/**
 * The photos fill the screen width. Screens from 961 to 1920 device pixels get the 1280 copy
 * of a Wikimedia demo photo, which looks the same under the shade at half the size of the
 * 1920 one; the site loader rounds every other width to one Wikimedia serves. The firm's own
 * photos on Cloudinary go through the site loader unchanged.
 */
function coverLoader(props: ImageLoaderProps): string {
  if (isWikimediaThumb(props.src) && props.width > 960 && props.width <= 1920) return imageLoader({ ...props, width: 1280 });
  return imageLoader(props);
}

/**
 * Home cover: photos that cross-fade behind the text (children), with a caption and the
 * slideshow controls along the bottom.
 *
 * - The active photo's progress bar is the clock: when its animation ends, the next photo
 *   shows. Pausing pauses the bar and the drift together.
 * - With reduced motion there is no animation, so nothing moves on its own; the bars still
 *   switch photos and the pause button is hidden as it has nothing to stop.
 * - Photos load one ahead: the first with the page (it is what phones paint first), each
 *   next one once the current has loaded, so a visitor who leaves early downloads one.
 */
export function HeroSlideshow({ slides, labels, children }: { slides: CoverSlide[]; labels: CoverLabels; children: ReactNode }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mounted, setMounted] = useState<ReadonlySet<number>>(() => new Set([0]));

  const next = (i: number) => (i + 1) % slides.length;
  const mount = (i: number) => setMounted((set) => (set.has(i) ? set : new Set(set).add(i)));
  // Showing a photo also starts loading the one after it.
  const show = (i: number) => {
    mount(i);
    mount(next(i));
    setActive(i);
  };
  const slide = slides[active];

  return (
    <div
      data-paused={paused || undefined}
      className="group/cover on-photo relative isolate flex min-h-[clamp(36rem,calc(100svh-11rem),54rem)] flex-col overflow-hidden bg-primary-hover text-white"
    >
      <div aria-hidden className="absolute inset-0 -z-10">
        {slides.map(
          (s, i) =>
            mounted.has(i) && (
              <Image
                key={s.src}
                src={s.src}
                loader={coverLoader}
                alt=""
                fill
                sizes="100vw"
                preload={i === 0}
                // The first photo starts the chain once it has loaded; later ones are loaded by show().
                onLoad={i === 0 ? () => mount(next(0)) : undefined}
                className={cn(
                  "object-cover transition-opacity duration-1000 ease-out motion-safe:animate-cover-drift group-data-[paused]/cover:[animation-play-state:paused]",
                  i === active ? "opacity-100" : "opacity-0",
                )}
              />
            ),
        )}
        <span className="cover-shade absolute inset-0" />
      </div>

      <div className="flex flex-1 items-center">{children}</div>

      {/* Caption over the controls, centred under the text and clear of the floating
          WhatsApp button; on phones the caption is kept narrow so the credit stays readable. */}
      <div className="shell flex flex-col-reverse items-center gap-1 pb-3 text-center sm:pb-5">
        {slides.length > 1 && (
          <div role="group" aria-label={labels.controls} className="flex shrink-0 items-center">
            {slides.map((s, i) => (
              <button
                key={s.src}
                type="button"
                aria-label={s.label}
                aria-current={i === active || undefined}
                onClick={() => show(i)}
                className="group/bar grid h-11 w-9 place-items-center px-1 sm:w-12"
              >
                <span className="relative h-[3px] w-full overflow-hidden rounded-full bg-white/30 transition-colors duration-200 group-hover/bar:bg-white/60">
                  {i === active && (
                    <span
                      onAnimationEnd={() => show(next(active))}
                      className="absolute inset-0 origin-left bg-white motion-safe:animate-cover-progress group-data-[paused]/cover:[animation-play-state:paused]"
                    />
                  )}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? labels.play : labels.pause}
              className="ml-1.5 grid size-11 place-items-center rounded-full ring-1 ring-white/35 transition-colors duration-200 ring-inset hover:bg-white/10 hover:ring-white motion-reduce:hidden"
            >
              {paused ? (
                <Play aria-hidden className="size-4" strokeWidth={2} />
              ) : (
                <Pause aria-hidden className="size-4" strokeWidth={2} />
              )}
            </button>
          </div>
        )}

        <div className="min-w-0 px-14 text-sm sm:px-0">
          <p className="flex items-center justify-center gap-1.5 font-medium">
            <MapPin aria-hidden className="size-4 shrink-0 text-brass-light" strokeWidth={2} />
            {slide.href ? (
              <Link href={slide.href} className="inline-flex items-center gap-1 hover:underline">
                {slide.caption}
                <ArrowUpRight aria-hidden className="size-4 shrink-0" strokeWidth={2} />
              </Link>
            ) : (
              <span>{slide.caption}</span>
            )}
          </p>
          {slide.credit && (
            <p className="mt-0.5 text-xs text-white/65">
              {labels.credit}: {slide.credit}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
