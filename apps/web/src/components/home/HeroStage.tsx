"use client";

import Image from "next/image";
import { Pause, Play } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { HeroSlide } from "./heroSlides";

const SLIDE_MS = 7000;

/**
 * Full-width hero with a slow cross-fading photo slideshow behind the content.
 * The bottom bar holds the page's footer slot (credentials) and the slideshow controls:
 * one progress bar per photo (click to jump), the caption, the credit and pause/play
 * (WCAG 2.2.2). With reduced motion it starts paused and the photos don't zoom.
 */
export function HeroStage({
  slides,
  captions,
  labels,
  children,
  footer,
}: {
  slides: HeroSlide[];
  captions: string[];
  labels: { pause: string; play: string; photo: string; credit: string; controls: string };
  children: ReactNode;
  footer: ReactNode;
}) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Zoom starts after mount, so the first paint matches the server render.
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = requestAnimationFrame(() => (reduced ? setPlaying(false) : setMoving(true)));
    return () => cancelAnimationFrame(id);
  }, []);

  const next = () => setActive((i) => (i + 1) % slides.length);
  const slide = slides[active];
  const label = (i: number) =>
    labels.photo
      .replace("{n}", String(i + 1))
      .replace("{total}", String(slides.length))
      .replace("{caption}", captions[i] ?? "");

  return (
    <section className="relative isolate overflow-hidden bg-foreground text-white">
      {/* Photos */}
      <div aria-hidden className="absolute inset-0 -z-20">
        {slides.map((s, i) => (
          <Image
            key={s.src}
            src={s.src}
            alt=""
            fill
            preload={i === 0}
            sizes="100vw"
            className={cn(
              "object-cover transition-[opacity,transform] ease-out duration-[1600ms,9000ms] motion-reduce:transition-none",
              i === active ? "opacity-100" : "opacity-0",
              moving && i === active ? "scale-110" : "scale-100",
            )}
          />
        ))}
      </div>
      {/* Shade: strong behind the text, lighter where the photo shows. */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-foreground/70 lg:bg-transparent lg:bg-linear-to-r lg:from-foreground/90 lg:via-foreground/60 lg:to-foreground/25"
      />
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-linear-to-t from-foreground/85 to-transparent" />

      {children}

      <div className="border-t border-white/15 bg-foreground/30 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-5 md:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          {footer}

          <div role="group" aria-label={labels.controls} className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? labels.pause : labels.play}
              className="grid size-11 shrink-0 place-items-center rounded-full ring-1 ring-white/30 transition-colors duration-200 hover:bg-white/10"
            >
              {playing ? (
                <Pause aria-hidden className="size-4" strokeWidth={2} />
              ) : (
                <Play aria-hidden className="size-4" strokeWidth={2} />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex gap-1.5">
                {slides.map((s, i) => (
                  <button
                    key={s.src}
                    type="button"
                    onClick={() => setActive(i)}
                    aria-label={label(i)}
                    aria-current={i === active}
                    className="group flex h-6 w-14 items-center sm:w-16"
                  >
                    <span className="relative block h-1 w-full overflow-hidden rounded-full bg-white/25 transition-colors group-hover:bg-white/40">
                      {i === active && (
                        <span
                          key={active}
                          onAnimationEnd={next}
                          style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: playing ? "running" : "paused" }}
                          // Paused keeps its place; with reduced motion the bar simply shows full.
                          className={cn("absolute inset-y-0 left-0 rounded-full bg-white", moving ? "hero-progress" : "w-full")}
                        />
                      )}
                      {i < active && <span className="absolute inset-0 rounded-full bg-white/70" />}
                    </span>
                  </button>
                ))}
              </div>
              <p aria-live="polite" className="mt-1.5 truncate text-sm font-medium">
                {captions[active]}
              </p>
              {slide.credit && (
                <p className="truncate text-xs text-white/70">
                  {labels.credit}: {slide.credit}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
